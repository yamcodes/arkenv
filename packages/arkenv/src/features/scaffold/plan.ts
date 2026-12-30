import path from "node:path";
import type { PackageManager } from "@/shared/package-manager";
import type { LoggerPort as Reporter } from "@/shared/ports/logger.port";
import type { ParsedTsConfig } from "@/shared/ports/project-scanner.port";
import type { WorkspacePort as Workspace } from "@/shared/ports/workspace.port";
import type { HostPreset } from "./presets";

/**
 * Check whether `candidate` is listed in `existingFiles`.
 *
 * Compares resolved paths so `/test/.env` matches `\test\.env` on Windows.
 *
 * @param existingFiles Paths already present in the workspace
 * @param candidate Path to look up
 * @returns Whether the candidate is already present
 */
export function hasExistingFile(
	existingFiles: readonly string[],
	candidate: string,
): boolean {
	const resolved = path.resolve(candidate);
	return existingFiles.some((file) => path.resolve(file) === resolved);
}

export type { Reporter, Workspace };

export type Validator = "arktype" | "zod" | "valibot";
export type Framework =
	| "vite"
	| "bun-fullstack"
	| "vanilla"
	| "nextjs"
	| "nuxt"
	| "rsbuild";
export type { PackageManager };

/**
 * Options chosen by the user or inferred for scaffolding the project.
 */
export type ProjectOptions = {
	mode?: "existing" | "new";
	example?: string;
	name?: string;
	path: string;
	validator: Validator;
	framework: Framework;
	bunFeatures?: ("serve" | "build")[];
	language: "ts"; // TODO: Support JS
	overwriteEnvSchemaFile?: boolean;
	envKeys?: string[];
	/**
	 * The ArkEnv agent skill is already present. Init does not install it;
	 * this only suppresses the next-steps recommendation.
	 */
	skillDetected?: boolean;
	disableCodegen?: boolean;
	wrapNextjsConfig?: boolean;
	envExampleContent?: string;
	gitignoreContent?: string;
	/**
	 * Hosting provider preset selected during init (`none` / Vercel / Netlify / Cloudflare / etc.).
	 */
	hostPreset?: HostPreset;
};

/**
 * Represents the complete plan of actions to scaffold ArkEnv.
 */
export type ScaffoldingPlan = {
	/**
	 * The target project root directory
	 */
	cwd: string;
	/**
	 * Files to be created or modified
	 */
	files: {
		path: string;
		content: string;
		action: "create" | "overwrite";
		label?: string;
	}[];
	/**
	 * TypeScript configuration updates
	 */
	tsConfig?: {
		path: string;
		action: "strict";
	};
	/**
	 * Dependencies to install
	 */
	install?: {
		packageManager: PackageManager;
		dependencies: string[];
		cwd?: string;
	};
	/**
	 * Framework-specific bootstrapping
	 */
	bootstrap?: {
		framework: Exclude<Framework, "vanilla">;
		path?: string;
		importPath?: string;
		bunFeatures?: ("serve" | "build")[];
		wrapNextjsConfig?: boolean;
		disableCodegen?: boolean;
	};
	/**
	 * Metadata for reporting
	 */
	metadata: {
		displayPath?: string;
		framework: Framework;
		validator: Validator;
		packageManager: PackageManager;
		importPath?: string;
		mode: "existing" | "new";
		example?: string;
		name?: string;
		skillDetected?: boolean;
		disableCodegen?: boolean;
	};
	/**
	 * Git clone information for new project flow
	 */
	clone?: {
		repository: string;
		example: string;
		targetName: string;
		/**
		 * Absolute path to copy the example into. Defaults to process.cwd() when absent.
		 */
		targetDir?: string;
	};
};

/**
 * The collected state of the user's workspace prior to scaffolding.
 */
export type CollectedState = {
	mode: "existing" | "new";
	cwd: string;
	options: ProjectOptions;
	detectedFramework: Framework;
	detectedBunFeatures?: ("serve" | "build")[];
	packageManager: PackageManager;
	/**
	 * Version or specifier of the app's `next` dependency. Only collected for
	 * Next.js apps that use ArkType.
	 */
	nextVersion?: string;
	/**
	 * Version or specifier of the app's `arktype` dependency. Only collected for
	 * Next.js apps that use ArkType.
	 */
	arktypeVersion?: string;
	tsConfig: {
		status: "strict" | "not_strict" | "not_found";
		file?: string;
		parsed?: ParsedTsConfig;
	};
	shouldUpdateTsConfig: boolean;
	existingFiles: string[];
	isYes: boolean;
};
