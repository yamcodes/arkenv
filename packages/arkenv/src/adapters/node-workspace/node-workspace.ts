import { type StdioOptions, spawn } from "node:child_process";
import fsp from "node:fs/promises";
import pc from "picocolors";
import { isPackageManager } from "@/shared/package-manager";
import type {
	BootstrapResult,
	BunFeature,
	LoggerPort,
	MissingBunPlugin,
	WorkspacePort,
} from "@/shared/ports";
import {
	bootstrapBunConfig,
	bootstrapNextjsConfig,
	bootstrapNuxtConfig,
	bootstrapRsbuildConfig,
	bootstrapViteConfig,
	findBunConfig,
	findNextjsConfig,
	findNuxtConfig,
	findRsbuildConfig,
	findViteConfig,
} from "./utils/bootstrappers";
import { findMissingBunPlugins } from "./utils/bun-registration";
import {
	ensureNextjsArkEnvTsConfig,
	updateTsConfigToStrict,
} from "./utils/tsconfig";

/**
 * Adapter implementation for WorkspacePort using Node.js APIs.
 */
export class NodeWorkspace implements WorkspacePort {
	constructor(
		private isQuiet: boolean,
		private stdio:
			| "inherit"
			| "ignore"
			| "pipe"
			| readonly (object | number | string | null | undefined)[],
		private logger?: Pick<LoggerPort, "error">,
	) {}

	async exists(filePath: string): Promise<boolean> {
		try {
			await fsp.access(filePath);
			return true;
		} catch {
			return false;
		}
	}

	async readFile(filePath: string): Promise<string> {
		return fsp.readFile(filePath, "utf-8");
	}

	async writeFile(filePath: string, content: string): Promise<void> {
		await fsp.writeFile(filePath, content, "utf-8");
	}

	async mkdir(dirPath: string, recursive?: boolean): Promise<void> {
		await fsp.mkdir(dirPath, { recursive });
	}

	async execute(
		command: string,
		args: string[] = [],
		cwd?: string,
	): Promise<void> {
		return new Promise<void>((resolve, reject) => {
			// Package managers are mostly `.cmd` files on Windows, which only start
			// through a shell. Their arguments are fixed names, so they need no
			// escaping. Node.js warns about a separate argument list with a shell.
			const useShell =
				process.platform === "win32" && isPackageManager(command);
			const options = {
				cwd,
				stdio: (this.isQuiet ? "pipe" : this.stdio) as StdioOptions,
				shell: useShell,
			};
			const child = useShell
				? spawn([command, ...args].join(" "), options)
				: spawn(command, args, options);

			let stdout = "";
			let stderr = "";
			const MAX_BUFFER = 10_000;

			if (this.isQuiet) {
				child.stdout?.on("data", (data: Buffer) => {
					stdout = (stdout + data.toString()).slice(-MAX_BUFFER);
				});
				child.stderr?.on("data", (data: Buffer) => {
					stderr = (stderr + data.toString()).slice(-MAX_BUFFER);
				});
			}

			child.on("close", (code: number | null, signal: string | null) => {
				if (code === 0) {
					resolve();
				} else {
					let message =
						code === null
							? `Command terminated by signal ${signal}`
							: `Command failed with code ${code}`;
					if (this.isQuiet) {
						if (stdout) message += `\n${pc.dim("STDOUT:")}\n${stdout}`;
						if (stderr) message += `\n${pc.red("STDERR:")}\n${stderr}`;
					}
					reject(new Error(message));
				}
			});

			child.on("error", reject);
		});
	}

	async updateTsConfigToStrict(filePath?: string) {
		return updateTsConfigToStrict(this, filePath);
	}

	async ensureNextjsArkEnvTsConfig(filePath?: string) {
		return ensureNextjsArkEnvTsConfig(this, filePath);
	}

	async findViteConfig(cwd?: string): Promise<string | null> {
		return findViteConfig(cwd);
	}

	async findBunConfig(cwd?: string): Promise<string | null> {
		return findBunConfig(cwd);
	}

	async findMissingBunPlugins(
		cwd: string,
		features?: BunFeature[],
	): Promise<MissingBunPlugin[]> {
		return findMissingBunPlugins(cwd, features);
	}

	async findNextjsConfig(cwd?: string): Promise<string | null> {
		return findNextjsConfig(cwd);
	}

	async findNuxtConfig(cwd?: string): Promise<string | null> {
		return findNuxtConfig(cwd);
	}

	async findRsbuildConfig(cwd?: string): Promise<string | null> {
		return findRsbuildConfig(cwd);
	}

	async bootstrapViteConfig(
		filePath: string,
		importPath: string,
		options?: { standard?: boolean },
	): Promise<BootstrapResult> {
		return bootstrapViteConfig(this, filePath, importPath, options);
	}

	async bootstrapBunConfig(
		configPath?: string | null,
		features?: ("serve" | "build")[],
		options?: { standard?: boolean },
	): Promise<BootstrapResult> {
		return bootstrapBunConfig(configPath, features, options);
	}

	async bootstrapNextjsConfig(
		filePath: string,
		disableCodegen?: boolean,
		options?: { standard?: boolean },
	): Promise<BootstrapResult> {
		return bootstrapNextjsConfig(this, filePath, disableCodegen, options);
	}

	async bootstrapNuxtConfig(
		filePath: string,
		options?: { standard?: boolean },
	): Promise<BootstrapResult> {
		return bootstrapNuxtConfig(this, filePath, options);
	}

	async bootstrapRsbuildConfig(
		filePath: string,
		options?: { standard?: boolean },
	): Promise<BootstrapResult> {
		return bootstrapRsbuildConfig(this, filePath, options);
	}
}
