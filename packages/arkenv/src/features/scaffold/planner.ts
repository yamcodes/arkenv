import path from "node:path";
import { shake } from "radashi";
import { compareSemver } from "@/shared/semver";
import { FRAMEWORKS } from "./frameworks";
import { getEnvDefaultsForExample } from "./frameworks/example-env-defaults";
import {
	type CollectedState,
	hasExistingFile,
	type ScaffoldingPlan,
} from "./plan";
import { getPresetEnvDefaults } from "./presets";
import { VALIDATORS } from "./validators";

/**
 * Create a ScaffoldingPlan based on the collected workspace state.
 *
 * @param state The collected state of the workspace.
 * @returns The resulting scaffolding plan.
 */
export function createPlan(state: CollectedState): ScaffoldingPlan {
	if (state.mode === "new") {
		return createNewProjectPlan(state);
	}
	return createExistingProjectPlan(state);
}

function isIgnored(lines: string[], target: string): boolean {
	return lines.some((line) => {
		const commentIndex = line.indexOf("#");
		const clean = (
			commentIndex !== -1 ? line.slice(0, commentIndex) : line
		).trim();
		if (!clean) return false;

		if (clean === target || clean === `/${target}`) return true;

		if (clean.includes("*")) {
			const regexStr = `^${clean.replace(/\./g, "\\.").replace(/\*/g, ".*").replace(/^\//, "/?")}$`;
			try {
				const regex = new RegExp(regexStr);
				return regex.test(target) || regex.test(`/${target}`);
			} catch {
				return false;
			}
		}

		return false;
	});
}

/**
 * Format env defaults as key=value lines.
 *
 * @param defaults Env var name to value map.
 * @returns Serialized .env content with trailing newline.
 */
export function formatEnvContent(defaults: Record<string, string>): string {
	return (
		Object.entries(defaults)
			.map(([k, v]) => `${k}=${v}`)
			.join("\n") + "\n"
	);
}

/**
 * Plan .env and .env.example files for existing projects.
 *
 * @param state Collected workspace state.
 * @param plan The scaffolding plan being built.
 */
export function planEnvFiles(
	state: CollectedState,
	plan: ScaffoldingPlan,
): void {
	const { cwd, options, existingFiles } = state;
	const frameworkStrategy = FRAMEWORKS[options.framework];
	const envPath = path.join(cwd, ".env");
	const envExamplePath = path.join(cwd, ".env.example");
	const hasEnv = hasExistingFile(existingFiles, envPath);
	const hasEnvExample = hasExistingFile(existingFiles, envExamplePath);

	const envDefaults = {
		...frameworkStrategy.getEnvDefaults(options.envKeys),
		...getPresetEnvDefaults(
			options.hostPreset ?? "none",
			frameworkStrategy.clientPrefix,
		),
	};

	if (!hasEnv) {
		const content =
			options.envExampleContent !== undefined
				? options.envExampleContent
				: formatEnvContent(envDefaults);
		plan.files.push({
			path: envPath,
			content,
			action: "create",
			label: "local environment variables",
		});
	}

	if (!hasEnvExample) {
		plan.files.push({
			path: envExamplePath,
			content: formatEnvContent(envDefaults),
			action: "create",
			label: "environment variables template",
		});
	}
}

/**
 * Plan .gitignore updates for existing projects.
 *
 * @param state Collected workspace state.
 * @param plan The scaffolding plan being built.
 */
export function planGitignoreFiles(
	state: CollectedState,
	plan: ScaffoldingPlan,
): void {
	const { cwd, options, existingFiles } = state;
	const gitignorePath = path.join(cwd, ".gitignore");
	const hasGitignore = hasExistingFile(existingFiles, gitignorePath);

	const ignoreArkEnv = options.framework === "nextjs";

	if (hasGitignore && options.gitignoreContent !== undefined) {
		const lines = options.gitignoreContent.split(/\r?\n/);
		const hasEnv = isIgnored(lines, ".env");
		const hasEnvLocal = isIgnored(lines, ".env.local");
		const hasArkEnv =
			isIgnored(lines, ".arkenv") || isIgnored(lines, ".arkenv/");

		if (!hasEnv || !hasEnvLocal || (ignoreArkEnv && !hasArkEnv)) {
			let suffix = "";
			if (!hasEnv || !hasEnvLocal) {
				suffix += "\n# Environment variables\n";
				if (!hasEnv) suffix += ".env\n";
				if (!hasEnvLocal) suffix += ".env.local\n";
			}
			if (ignoreArkEnv && !hasArkEnv) {
				suffix += "\n# ArkEnv generated factory\n.arkenv/\n";
			}

			const newContent = options.gitignoreContent.endsWith("\n")
				? `${options.gitignoreContent}${suffix.trim()}\n`
				: `${options.gitignoreContent}\n${suffix.trim()}\n`;
			plan.files.push({
				path: gitignorePath,
				content: newContent,
				action: "overwrite",
				label: ".gitignore update",
			});
		}
	} else if (!hasGitignore) {
		let content = "# Environment variables\n.env\n.env.local\n";
		if (ignoreArkEnv) {
			content += "\n# ArkEnv generated factory\n.arkenv/\n";
		}
		plan.files.push({
			path: gitignorePath,
			content,
			action: "create",
			label: ".gitignore file",
		});
	}
}

function createBaseMetadata(
	state: CollectedState,
): ScaffoldingPlan["metadata"] {
	const { mode, options, packageManager } = state;
	const projectName =
		options.name && options.name !== "."
			? path.basename(options.name)
			: undefined;

	return shake({
		displayPath: "",
		framework: options.framework,
		validator: options.validator,
		packageManager,
		importPath: "",
		mode,
		example: options.example,
		name: projectName,
		skillDetected: options.skillDetected,
		disableCodegen: options.disableCodegen,
	}) as ScaffoldingPlan["metadata"];
}

/**
 * Build a scaffolding plan for a new project cloned from an example.
 *
 * @param state Collected workspace state.
 * @returns The new-project scaffolding plan.
 */
export function createNewProjectPlan(state: CollectedState): ScaffoldingPlan {
	const { options, packageManager, cwd } = state;

	if (!options.example) {
		throw new Error("New project scaffolding requires an example.");
	}

	const targetDir =
		options.name && options.name !== "."
			? path.join(cwd, options.name)
			: undefined;
	const targetName =
		options.name && options.name !== "."
			? path.basename(options.name)
			: path.basename(cwd);

	const plan: ScaffoldingPlan = {
		files: [],
		cwd,
		metadata: createBaseMetadata(state),
		clone: {
			repository: "https://github.com/yamcodes/arkenv.git",
			example: options.example,
			targetName,
			...(targetDir !== undefined && { targetDir }),
		},
		install: {
			packageManager,
			dependencies: [],
			...(targetDir !== undefined && { cwd: targetDir }),
		},
	};

	const envContent = formatEnvContent(
		getEnvDefaultsForExample(options.example, () =>
			FRAMEWORKS[options.framework].getEnvDefaults(),
		),
	);
	const targetDirResolved = targetDir ?? cwd;

	plan.files.push(
		{
			path: path.join(targetDirResolved, ".env"),
			content: envContent,
			action: "create",
			label: "local environment variables",
		},
		{
			path: path.join(targetDirResolved, ".env.example"),
			content: envContent,
			action: "create",
			label: "environment variables template",
		},
	);

	plan.metadata.displayPath = "./src/env.ts";
	plan.metadata.importPath = "./src/env";

	return plan;
}

/**
 * The major version of the ArkEnv libraries that `init` sets up.
 *
 * Without it, a package manager with a release age limit can fall back to an
 * older major version when a new one has just been published.
 */
const ARKENV_MAJOR = "1";

/** The first Next.js version that can bundle ArkType 3. */
const FIRST_NEXT_WITH_ARKTYPE_3 = "14.2.5";

/**
 * Choose the validator package to install, pinning ArkType 2 for Next.js
 * versions that can't bundle ArkType 3.
 *
 * An app that already lists ArkType 3 or later is not downgraded.
 *
 * @param state Collected workspace state.
 * @returns The package specifier to install.
 */
function getValidatorDependency(state: CollectedState): string {
	const { options, nextVersion, arktypeVersion } = state;
	const isAffected =
		options.framework === "nextjs" &&
		options.validator === "arktype" &&
		nextVersion !== undefined &&
		// A partial version such as `14.2` is a range, so it can't be compared.
		/^\d+\.\d+\.\d+/.test(nextVersion) &&
		compareSemver(nextVersion, FIRST_NEXT_WITH_ARKTYPE_3) < 0;
	const canInstallArkType2 =
		arktypeVersion === undefined || /^[\^~]?2(?:\.|$)/.test(arktypeVersion);

	return isAffected && canInstallArkType2 ? "arktype@2" : options.validator;
}

/**
 * Build a scaffolding plan for an existing project.
 *
 * @param state Collected workspace state.
 * @returns The existing-project scaffolding plan.
 */
export function createExistingProjectPlan(
	state: CollectedState,
): ScaffoldingPlan {
	const {
		options,
		packageManager,
		tsConfig,
		shouldUpdateTsConfig,
		cwd,
		existingFiles,
	} = state;

	const frameworkStrategy = FRAMEWORKS[options.framework];
	const validatorStrategy = VALIDATORS[options.validator];
	const targetPath = path.resolve(cwd, options.path);
	const targetDir = path.dirname(targetPath);

	const plan: ScaffoldingPlan = {
		files: [],
		cwd,
		metadata: createBaseMetadata(state),
	};

	const fileParams = {
		targetPath,
		targetDir,
		cwd,
		existingFiles,
		overwriteEnvSchemaFile: options.overwriteEnvSchemaFile,
		path: options.path,
		tsConfig,
	};

	plan.files.push(
		...frameworkStrategy.getSchemaFiles(validatorStrategy, options, fileParams),
	);

	planEnvFiles(state, plan);
	planGitignoreFiles(state, plan);

	// Framework packages mark the engine as an optional peer dependency, which
	// package managers don't install, so every scaffold installs it directly.
	const enginePkg =
		options.validator === "arktype" ? "@arkenv/core" : "@arkenv/standard";

	const deps = [
		enginePkg,
		getValidatorDependency(state),
		...(options.validator === "valibot" ? ["@valibot/to-json-schema"] : []),
		...frameworkStrategy.getDependencies(options),
	];

	plan.install = {
		packageManager,
		dependencies: Array.from(new Set(deps), (dep) =>
			dep.startsWith("@arkenv/") ? `${dep}@${ARKENV_MAJOR}` : dep,
		),
	};

	if (shouldUpdateTsConfig && tsConfig.file) {
		plan.tsConfig = {
			path: path.resolve(cwd, tsConfig.file),
			action: "strict",
		};
	}

	const bootstrap = frameworkStrategy.bootstrap(options);
	if (bootstrap) {
		plan.bootstrap = bootstrap;
	}

	const relPath = path.relative(cwd, targetPath).replace(/\\/g, "/");
	const displayPath = relPath.startsWith(".") ? relPath : `./${relPath}`;
	const importPath = displayPath.replace(/\.(ts|js|tsx|jsx)$/, "");

	plan.metadata.displayPath = displayPath;
	plan.metadata.importPath = importPath;
	if (plan.bootstrap) {
		plan.bootstrap.importPath = importPath;
	}

	return plan;
}
