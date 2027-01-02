import fs from "node:fs";
import module from "node:module";
import path from "node:path";
import { precompileEnvModule } from "@arkenv/build/precompile";
import { resolveSchemaPath } from "@/features/schema-loader";
import type {
	LoggerPort,
	ProjectScannerPort,
	WorkspacePort,
} from "@/shared/ports";
import { PROTOCOL_ERROR_CODES, sanitizeSecretText } from "@/shared/protocol";

/**
 * Input parameters for the 'compile' command.
 */
export type CompileInput = {
	schema?: string;
	out?: string;
	cwd?: string;
};

declare const Bun:
	| {
			Transpiler: new (options: {
				loader: "ts";
			}) => { transformSync: (code: string) => string };
	  }
	| undefined;

/**
 * Remove the types from TypeScript code.
 *
 * @param code The TypeScript code
 * @returns The JavaScript code
 * @throws If Node.js can't do it, because it's too old or the code has syntax
 * that isn't only types, like an enum
 */
function stripTypes(code: string): string {
	if (typeof Bun !== "undefined") {
		return new Bun.Transpiler({ loader: "ts" }).transformSync(code);
	}
	if (!module.stripTypeScriptTypes) {
		throw new Error("arkenv compile needs Node.js 22.13 or later.");
	}
	// Some versions of Node.js warn that this is experimental
	const { emitWarning } = process;
	process.emitWarning = () => {};
	try {
		return module.stripTypeScriptTypes(code);
	} finally {
		process.emitWarning = emitWarning;
	}
}

/**
 * Use case for compiling the schema ahead of time into a JavaScript module.
 */
export class CompileUseCase {
	/**
	 * Create a CompileUseCase with the ports used to locate the schema.
	 *
	 * @param logger Port for console logging and structured reporting
	 * @param workspace Port for checking filesystem existence
	 * @param scanner Port for detecting schema paths
	 */
	constructor(
		private readonly logger: LoggerPort,
		private readonly workspace: WorkspacePort,
		private readonly scanner: ProjectScannerPort,
	) {}

	/**
	 * Compile the project's schema and write the result.
	 *
	 * @param input The schema to compile and the file to write
	 * @returns Process exit code (0 if the file was written, 1 if the schema can't be compiled, 2 for wrong arguments or a missing schema)
	 */
	async execute(input: CompileInput): Promise<number> {
		const cwd = input.cwd ?? process.cwd();

		if (!input.out || !/\.m?js$/.test(input.out)) {
			return this.fail(
				PROTOCOL_ERROR_CODES.CLI_INVALID_ARGUMENT,
				"Pass the file to write with --out, ending in .js or .mjs. For example: arkenv compile src/env.ts --out dist/env.js",
				2,
			);
		}

		const schemaPath = await resolveSchemaPath(
			cwd,
			this.workspace,
			this.scanner,
			input.schema,
		);
		if (!schemaPath) {
			return this.fail(
				PROTOCOL_ERROR_CODES.CLI_SCHEMA_NOT_FOUND,
				input.schema
					? `Schema file not found at "${path.resolve(cwd, input.schema)}".`
					: "Could not locate your schema file. Place it at a convention path (env.ts or src/env.ts) or pass its path: arkenv compile <path> --out <file>",
				2,
			);
		}

		const out = path.resolve(cwd, input.out);
		if (out === schemaPath) {
			return this.fail(
				PROTOCOL_ERROR_CODES.CLI_INVALID_ARGUMENT,
				"--out is the schema itself. Write the compiled module to another file.",
				2,
			);
		}

		try {
			const { code } = await precompileEnvModule(schemaPath);
			const compiled = stripTypes(code);
			fs.mkdirSync(path.dirname(out), { recursive: true });
			fs.writeFileSync(out, compiled);
		} catch (error) {
			return this.fail(
				PROTOCOL_ERROR_CODES.CLI_COMPILE_FAILED,
				sanitizeSecretText(
					error instanceof Error ? error.message : String(error),
				),
				1,
			);
		}

		const schema = path.relative(cwd, schemaPath);
		const file = path.relative(cwd, out);
		if (this.logger.isJson) {
			this.logger.reportCompleted({
				ok: true,
				commandId: "compile",
				result: { schema: { path: schema }, file: { path: file } },
				exitCode: 0,
				diagnostics: [],
				nextActions: [],
			});
		} else {
			this.logger.success(`Compiled ${schema} to ${file}`);
		}
		return 0;
	}

	/** Report an error and return its exit code. */
	private fail(code: string, summary: string, exitCode: number): number {
		if (this.logger.isJson) {
			this.logger.reportErrored({
				ok: false,
				commandId: "compile",
				error: { code, severity: "error", summary, nextActions: [] },
				diagnostics: [],
				nextActions: [],
			});
		} else {
			this.logger.error(summary);
		}
		return exitCode;
	}
}
