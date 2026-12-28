import path from "node:path";
import {
	type DeclaredSchemaKey,
	resolveSchemaPath,
} from "@/features/schema-loader";
import {
	type LoggerPort,
	type ProjectScannerPort,
	SCHEMA_LOAD_ERROR_CODES,
	type SchemaLoaderPort,
	type WorkspacePort,
} from "@/shared/ports";
import {
	type Diagnostic,
	type NextAction,
	PROTOCOL_ERROR_CODES,
	sanitizeSecretText,
} from "@/shared/protocol";

type LoadSchemaInput = {
	commandId: "audit" | "check";
	cwd: string;
	isJson: boolean;
	/** Path from `--schema` */
	schema?: string;
};

type LoadSchemaPorts = {
	logger: LoggerPort;
	workspace: WorkspacePort;
	scanner: ProjectScannerPort;
	schemaLoader: SchemaLoaderPort;
};

type LoadedSchema =
	| {
			ok: true;
			schemaPath: string;
			/** Schema path relative to `cwd`, for messages */
			relSchemaPath: string;
			keys: DeclaredSchemaKey[];
	  }
	| { ok: false; exitCode: number };

const INIT_ACTION: NextAction = {
	kind: "run-command",
	label: "Initialize a new ArkEnv schema",
	command: "{bin} init",
};

/**
 * Find and load the project's schema, and report why when that fails.
 *
 * Loading captures the schema without validating the environment.
 *
 * @param input The running command, its folder, and an optional schema path
 * @param ports Ports used to find, load, and report on the schema
 * @returns The schema's path and keys, or the exit code to stop with
 */
export async function loadSchema(
	{ commandId, cwd, isJson, schema }: LoadSchemaInput,
	{ logger, workspace, scanner, schemaLoader }: LoadSchemaPorts,
): Promise<LoadedSchema> {
	const fail = (error: Omit<Diagnostic, "code" | "severity">): LoadedSchema => {
		if (isJson) {
			logger.reportErrored({
				ok: false,
				commandId,
				error: {
					code: PROTOCOL_ERROR_CODES.CLI_SCHEMA_NOT_FOUND,
					severity: "error",
					...error,
				},
				diagnostics: [],
				nextActions: error.nextActions,
			});
		} else {
			logger.error(error.summary);
		}
		return { ok: false, exitCode: 2 };
	};

	const schemaPath = await resolveSchemaPath(cwd, workspace, scanner, schema);
	if (!schemaPath) {
		return fail({
			summary: schema
				? `Schema file not found at "${path.resolve(cwd, schema)}".`
				: "Could not locate your schema file. Place it at a convention path (env.ts or src/env.ts) or specify --schema <path>.",
			why: "The schema file could not be found via --schema or convention paths.",
			docsUrl: `https://arkenv.js.org/docs/reference/${commandId}`,
			nextActions: [INIT_ACTION],
		});
	}

	const relSchemaPath = path.relative(cwd, schemaPath) || schemaPath;
	const result = await schemaLoader.load({ schemaPath });
	if (result.ok) {
		return { ok: true, schemaPath, relSchemaPath, keys: result.keys };
	}

	const summary = sanitizeSecretText(result.message);
	const where = { path: relSchemaPath };
	if (result.code === SCHEMA_LOAD_ERROR_CODES.ERR_INSPECT_NO_CALL) {
		return fail({ summary, where, nextActions: [INIT_ACTION] });
	}

	const why = result.cause
		? sanitizeSecretText(
				result.cause instanceof Error
					? (result.cause.stack ?? result.cause.message)
					: String(result.cause),
			)
		: undefined;
	const failure = fail({
		summary,
		...(why ? { why } : {}),
		where,
		nextActions: [
			{ kind: "edit-file", label: `Fix errors in ${relSchemaPath}`, where },
		],
	});
	if (why && !isJson) logger.warn(why);
	return failure;
}
