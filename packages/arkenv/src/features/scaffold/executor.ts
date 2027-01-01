import path from "node:path";
import { isMap, parseDocument } from "yaml";
import { findFlatSchemaPath } from "@/features/schema-loader/resolve-schema-path";
import type { Diagnostic } from "@/shared/protocol";
import { code, symbol } from "@/shared/visuals";
import { cloneExample } from "./cloner";
import { integrationEntry, usesStandardEngine } from "./engine";
import {
	bunPluginNotRegistered,
	pluginNotRegistered,
	tsConfigNotUpdated,
} from "./manual-steps";
import { isWrappedNextjsConfig } from "./nextjs-config";
import type { Reporter, ScaffoldingPlan, Workspace } from "./plan";
import { getInstallCommand, getNextStepsNote } from "./utils";

const APPROVED_PNPM_BUILDS = ["esbuild"];

/**
 * Executes a ScaffoldingPlan by performing workspace modifications,
 * installing dependencies, and bootstrapping framework configurations.
 */
export class Executor {
	/**
	 * Creates an executor with workspace operations and reporting for CLI users.
	 */
	constructor(
		private workspace: Workspace,
		private reporter: Reporter,
	) {}

	/**
	 * Applies a scaffolding plan to the workspace and reports next steps for CLI users.
	 */
	async execute(plan: ScaffoldingPlan) {
		const s = this.reporter.spinner();
		s.start("Scaffolding ArkEnv configuration...");

		try {
			let frameworkConfigBootstrapped = false;
			// 0. Handle project cloning for New Project Flow
			if (plan.clone) {
				s.stop("Starting new project scaffolding...");
				this.reporter.step(`Cloning example ${code(plan.clone.example)}...`);

				await cloneExample(
					this.workspace,
					plan.clone,
					plan.metadata.packageManager,
				);

				const destDir = plan.clone.targetDir ?? process.cwd();
				const schemaFile = await findFlatSchemaPath(destDir, this.workspace);
				if (schemaFile) {
					const relPath = path
						.relative(destDir, schemaFile)
						.replace(/\\/g, "/");
					const displayPath = relPath.startsWith(".")
						? relPath
						: `./${relPath}`;
					plan.metadata.displayPath = displayPath;
					plan.metadata.importPath = displayPath.replace(
						/\.(ts|js|tsx|jsx)$/,
						"",
					);
				} else {
					delete plan.metadata.displayPath;
					delete plan.metadata.importPath;
				}
				if (
					plan.metadata.framework === "nextjs" &&
					!plan.metadata.disableCodegen
				) {
					frameworkConfigBootstrapped = await isWrappedNextjsConfig(
						this.workspace,
						destDir,
					);
				}

				s.start("Scaffolding complete, finalizing...");
			}

			// 1. Create directories and write files
			for (const file of plan.files) {
				if (
					file.action === "create" &&
					(await this.workspace.exists(file.path))
				) {
					continue;
				}

				await this.workspace.mkdir(path.dirname(file.path), true);
				await this.workspace.writeFile(file.path, file.content);
			}

			s.stop("Configuration scaffolded!");

			// 2. Install dependencies
			if (plan.install && process.env.SKIP_INSTALL !== "true") {
				if (plan.install.packageManager === "pnpm") {
					await this.configurePnpmBuilds(plan.install.cwd ?? plan.cwd);
				}
				this.reporter.step(
					`Installing dependencies with ${code(plan.install.packageManager)}...`,
				);
				const [cmd, args] = getInstallCommand(
					plan.install.packageManager,
					plan.install.dependencies,
				);
				await this.workspace.execute(cmd, args, plan.install.cwd ?? plan.cwd);
			}

			// Steps the user still has to do by hand
			const diagnostics: Diagnostic[] = [];

			// 3. TS Config
			let tsConfigUpdated = false;
			if (plan.tsConfig) {
				const tsResult = await this.workspace.updateTsConfigToStrict(
					plan.tsConfig.path,
				);
				if (tsResult.status === "updated") {
					this.reporter.info(
						`Enforced strict: true in your ${code(tsResult.file!)}`,
					);
					tsConfigUpdated = true;
				} else if (tsResult.status === "error") {
					this.reporter.warn(
						`Could not automatically update ${code(tsResult.file || "tsconfig.json")}. Please ensure 'strict: true' is set manually.`,
					);
					diagnostics.push(tsConfigNotUpdated(plan.cwd, plan.tsConfig.path));
				}
			}

			// 4. Framework bootstrapping
			if (plan.bootstrap) {
				const standard = usesStandardEngine(plan.metadata.validator);
				const engine = { standard };
				if (plan.bootstrap.framework === "vite") {
					const viteConfigPath = await this.workspace.findViteConfig(plan.cwd);
					const vitePlugin = integrationEntry("@arkenv/vite-plugin", standard);
					if (viteConfigPath) {
						this.reporter.step("Bootstrapping Vite plugin...");
						const result = await this.workspace.bootstrapViteConfig(
							viteConfigPath,
							plan.bootstrap.importPath || "./src/env",
							engine,
						);
						if (result.success) {
							if (result.updated) {
								this.reporter.info(
									`Updated ${code(path.basename(viteConfigPath))}`,
								);
							}
						} else {
							this.reporter.warn(
								`Could not automatically update ${code(path.basename(viteConfigPath))}: ${result.error}`,
							);
							this.reporter.info(`Please add ${code(vitePlugin)} manually.`);
							diagnostics.push(
								pluginNotRegistered({
									framework: "vite",
									cwd: plan.cwd,
									standard,
									configPath: viteConfigPath,
									error: result.error,
								}),
							);
						}
					} else {
						this.reporter.info(
							`No Vite config found - please add ${code(vitePlugin)} to your Vite config manually.`,
						);
						diagnostics.push(
							pluginNotRegistered({
								framework: "vite",
								cwd: plan.cwd,
								standard,
								configPath: null,
							}),
						);
					}
				} else if (plan.bootstrap.framework === "bun-fullstack") {
					const bunConfigPath = await this.workspace.findBunConfig(plan.cwd);
					const result = await this.workspace.bootstrapBunConfig(
						bunConfigPath,
						plan.bootstrap.bunFeatures,
						engine,
					);
					if (result.success && result.instructions) {
						this.reporter.info(result.instructions);
					} else if (!result.success) {
						this.reporter.error(result.error || "Bun bootstrap failed");
					}
					const missing = await this.workspace.findMissingBunPlugins(
						plan.cwd,
						plan.bootstrap.bunFeatures,
					);
					diagnostics.push(
						...missing.map((place) =>
							bunPluginNotRegistered(plan.cwd, standard, place),
						),
					);
				} else if (plan.bootstrap.framework === "nextjs") {
					// Only generate env.gen.ts when codegen is enabled and a schema path is known
					if (!plan.bootstrap.disableCodegen && plan.metadata.displayPath) {
						this.reporter.step("Generating Next.js environment bindings...");
						const script = `import('@arkenv/nextjs/config').then(({ runCodegen }) => { const path = require('path'); const schemaPath = path.resolve(process.cwd(), '${plan.metadata.displayPath}'); const outputPath = path.join(process.cwd(), '.arkenv', 'env.gen.ts'); runCodegen(schemaPath, outputPath, ${standard}); }).catch(err => { console.error(err); process.exit(1); });`;
						try {
							await this.workspace.execute("node", ["-e", script], plan.cwd);
							this.reporter.info(
								`Generated ${code(".arkenv/env.gen.ts")} for Next.js`,
							);
							const tsResult = await this.workspace.ensureNextjsArkEnvTsConfig(
								plan.tsConfig?.path,
							);
							if (tsResult.status === "updated") {
								this.reporter.info(
									`Mapped ${code("@/.arkenv")} in ${code(tsResult.file || "tsconfig.json")}`,
								);
							}
						} catch {
							this.reporter.warn(
								`Failed to automatically generate ${code(".arkenv/env.gen.ts")}. It will be generated when you start your dev server.`,
							);
						}
					}

					// Bootstrap Next.js config wrapper
					if (plan.bootstrap.wrapNextjsConfig !== false) {
						this.reporter.step("Bootstrapping Next.js config...");
						const nextjsConfigPath = await this.workspace.findNextjsConfig(
							plan.cwd,
						);
						if (nextjsConfigPath) {
							const result = await this.workspace.bootstrapNextjsConfig(
								nextjsConfigPath,
								plan.bootstrap.disableCodegen,
								engine,
							);
							if (result.success) {
								if (result.updated) {
									this.reporter.info(
										`Updated ${code(path.basename(nextjsConfigPath))}`,
									);
									frameworkConfigBootstrapped = true;
								} else {
									this.reporter.info(
										`${code(path.basename(nextjsConfigPath))} already uses withArkEnv`,
									);
									frameworkConfigBootstrapped = true;
								}
							} else {
								this.reporter.warn(
									`Could not automatically update ${code(path.basename(nextjsConfigPath))}: ${result.error}`,
								);
								diagnostics.push(
									pluginNotRegistered({
										framework: "nextjs",
										cwd: plan.cwd,
										standard,
										disableCodegen: plan.bootstrap.disableCodegen,
										configPath: nextjsConfigPath,
										error: result.error,
									}),
								);
							}
						} else {
							this.reporter.info(
								`No Next.js config found. Please wrap your config with ${code("withArkEnv")} manually.`,
							);
							diagnostics.push(
								pluginNotRegistered({
									framework: "nextjs",
									cwd: plan.cwd,
									standard,
									disableCodegen: plan.bootstrap.disableCodegen,
									configPath: null,
								}),
							);
						}
					}
				} else if (plan.bootstrap.framework === "nuxt") {
					// Bootstrap Nuxt config wrapper
					this.reporter.step("Bootstrapping Nuxt config...");
					const nuxtModule = integrationEntry(
						"@arkenv/nuxt",
						standard,
						"module",
					);
					const nuxtConfigPath = await this.workspace.findNuxtConfig(plan.cwd);
					if (nuxtConfigPath) {
						const result = await this.workspace.bootstrapNuxtConfig(
							nuxtConfigPath,
							engine,
						);
						if (result.success) {
							if (result.updated) {
								this.reporter.info(
									`Updated ${code(path.basename(nuxtConfigPath))}`,
								);
							} else {
								this.reporter.info(
									`${code(path.basename(nuxtConfigPath))} already registers ${nuxtModule}`,
								);
							}
							frameworkConfigBootstrapped = true;
						} else {
							this.reporter.warn(
								`Could not automatically update ${code(path.basename(nuxtConfigPath))}: ${result.error}`,
							);
							diagnostics.push(
								pluginNotRegistered({
									framework: "nuxt",
									cwd: plan.cwd,
									standard,
									configPath: nuxtConfigPath,
									error: result.error,
								}),
							);
						}
					} else {
						this.reporter.info(
							`No Nuxt config found. Please register ${code(nuxtModule)} manually.`,
						);
						diagnostics.push(
							pluginNotRegistered({
								framework: "nuxt",
								cwd: plan.cwd,
								standard,
								configPath: null,
							}),
						);
					}
				} else if (plan.bootstrap.framework === "rsbuild") {
					this.reporter.step("Bootstrapping Rsbuild plugin...");
					const rsbuildPlugin = integrationEntry(
						"@arkenv/rsbuild-plugin",
						standard,
					);
					const rsbuildConfigPath = await this.workspace.findRsbuildConfig(
						plan.cwd,
					);
					if (rsbuildConfigPath) {
						const result = await this.workspace.bootstrapRsbuildConfig(
							rsbuildConfigPath,
							engine,
						);
						if (result.success) {
							if (result.updated) {
								this.reporter.info(
									`Updated ${code(path.basename(rsbuildConfigPath))}`,
								);
							} else {
								this.reporter.info(
									`${code(path.basename(rsbuildConfigPath))} already registers ${rsbuildPlugin}`,
								);
							}
							frameworkConfigBootstrapped = true;
						} else {
							this.reporter.warn(
								`Could not automatically update ${code(path.basename(rsbuildConfigPath))}: ${result.error}`,
							);
							this.reporter.info(`Please add ${code(rsbuildPlugin)} manually.`);
							diagnostics.push(
								pluginNotRegistered({
									framework: "rsbuild",
									cwd: plan.cwd,
									standard,
									configPath: rsbuildConfigPath,
									error: result.error,
								}),
							);
						}
					} else {
						this.reporter.info(
							`No Rsbuild config found - please add ${code(rsbuildPlugin)} to your Rsbuild config manually.`,
						);
						diagnostics.push(
							pluginNotRegistered({
								framework: "rsbuild",
								cwd: plan.cwd,
								standard,
								configPath: null,
							}),
						);
					}
				}
			}

			const note = getNextStepsNote(plan, frameworkConfigBootstrapped);
			if (note.message) {
				this.reporter.note(note.message, note.title);
			}

			this.reporter.finish(
				`${symbol} ArkEnv scaffolding complete. Happy coding!`,
				{
					...(plan.metadata.displayPath !== undefined && {
						path: plan.metadata.displayPath,
					}),
					framework: plan.metadata.framework,
					validator: plan.metadata.validator,
					packageManager: plan.metadata.packageManager,
					tsConfigUpdated,
				},
				"init",
				diagnostics,
			);
		} catch (error) {
			s.stop("Scaffolding failed.");
			throw error;
		}
	}

	/**
	 * Configure pnpm-specific whitelisting for esbuild and other native build dependencies.
	 * Writes approved builds under `pnpm-workspace.yaml#allowBuilds` (supported since pnpm 10.26.0; `package.json#pnpm` is ignored on pnpm 11+).
	 *
	 * @param installCwd The directory where the installation will run
	 */
	private async configurePnpmBuilds(installCwd: string): Promise<void> {
		const pnpmWorkspacePath = path.join(installCwd, "pnpm-workspace.yaml");
		let workspaceContent = "";
		if (await this.workspace.exists(pnpmWorkspacePath)) {
			try {
				workspaceContent = await this.workspace.readFile(pnpmWorkspacePath);
			} catch {
				// Ignore and treat as empty/non-existent
			}
		}

		const updatedContent = this.updatePnpmWorkspaceYaml(workspaceContent);
		try {
			await this.workspace.writeFile(pnpmWorkspacePath, updatedContent);
		} catch (e) {
			this.reporter.warn(`Could not write pnpm-workspace.yaml: ${e}`);
		}
	}

	/**
	 * Update the content of a pnpm-workspace.yaml file to allow approved builds.
	 *
	 * @param content The original content of the pnpm-workspace.yaml file
	 * @returns The updated content with allowBuilds populated
	 */
	private updatePnpmWorkspaceYaml(content: string): string {
		const doc = parseDocument(content || "");

		if (!doc.has("allowBuilds")) {
			doc.set("allowBuilds", doc.createNode({}));
		}

		let allowBuilds = doc.get("allowBuilds");

		if (!isMap(allowBuilds)) {
			doc.set("allowBuilds", doc.createNode({}));
			allowBuilds = doc.get("allowBuilds");
		}

		if (isMap(allowBuilds)) {
			for (const dep of APPROVED_PNPM_BUILDS) {
				if (allowBuilds.get(dep) !== true) {
					allowBuilds.set(dep, true);
				}
			}
		}

		return String(doc);
	}
}
