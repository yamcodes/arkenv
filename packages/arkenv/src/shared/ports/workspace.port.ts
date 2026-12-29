/**
 * Represents the result of a configuration bootstrap operation.
 */
export type BootstrapResult =
	| {
			success: true;
			updated?: boolean;
			instructions?: string;
	  }
	| {
			success: false;
			updated?: boolean;
			error: string;
	  };

/** A Bun API that bundles client code. */
export type BunFeature = "serve" | "build";

/**
 * A place in a Bun project where the ArkEnv plugin isn't registered yet.
 */
export type MissingBunPlugin = {
	feature: BunFeature;
	/** File that needs the edit. It may not exist. Left out when unknown. */
	path?: string;
};

/**
 * Port interface for basic file system operations.
 */
export type FileSystemPort = {
	exists(path: string): Promise<boolean>;
	readFile(path: string): Promise<string>;
	writeFile(path: string, content: string): Promise<void>;
	mkdir(path: string, recursive?: boolean): Promise<void>;
	/**
	 * Executes a command without a shell, except for package managers on Windows.
	 * Never pass user input to a package manager, because it isn't escaped.
	 * As there is usually no shell, `command` MUST be strictly the executable name (e.g., "pnpm", not "pnpm dlx")
	 * and any subsequent arguments must be passed in the `args` array.
	 */
	execute(command: string, args?: string[], cwd?: string): Promise<void>;
};

/**
 * Port interface for workspace configuration and framework-specific operations.
 */
export type ConfigPort = {
	updateTsConfigToStrict(path?: string): Promise<{
		status: "updated" | "already_strict" | "not_found" | "error";
		file?: string;
	}>;
	ensureNextjsArkEnvTsConfig(path?: string): Promise<{
		status: "updated" | "already_configured" | "not_found" | "error";
		file?: string;
	}>;
	findViteConfig(cwd?: string): Promise<string | null>;
	findBunConfig(cwd?: string): Promise<string | null>;
	findMissingBunPlugins(
		cwd: string,
		features?: BunFeature[],
	): Promise<MissingBunPlugin[]>;
	findNextjsConfig(cwd?: string): Promise<string | null>;
	findNuxtConfig(cwd?: string): Promise<string | null>;
	findRsbuildConfig(cwd?: string): Promise<string | null>;
	bootstrapViteConfig(
		path: string,
		importPath: string,
		options?: { standard?: boolean },
	): Promise<BootstrapResult>;
	bootstrapBunConfig(
		path: string | null | undefined,
		features?: ("serve" | "build")[],
		options?: { standard?: boolean },
	): Promise<BootstrapResult>;
	bootstrapNextjsConfig(
		path: string,
		disableCodegen?: boolean,
		options?: { standard?: boolean },
	): Promise<BootstrapResult>;
	bootstrapNuxtConfig(
		path: string,
		options?: { standard?: boolean },
	): Promise<BootstrapResult>;
	bootstrapRsbuildConfig(
		path: string,
		options?: { standard?: boolean },
	): Promise<BootstrapResult>;
};

/**
 * Combined port interface for interacting with the user's workspace.
 * @deprecated Use FileSystemPort or ConfigPort directly where possible.
 */
export type WorkspacePort = FileSystemPort & ConfigPort;
