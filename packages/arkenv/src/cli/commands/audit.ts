import type { ProjectFile } from "@repo/audit";
import { indent } from "@repo/utils";
import pc from "picocolors";
import { type AuditFinding, type AuditRule, auditCode } from "@/features/audit";
import type {
	LoggerPort,
	ProjectScannerPort,
	SchemaLoaderPort,
	WorkspacePort,
} from "@/shared/ports";
import { type Diagnostic, PROTOCOL_ERROR_CODES } from "@/shared/protocol";
import { loadSchema } from "./load-schema";

/**
 * Input parameters for the 'audit' command.
 */
export type AuditInput = {
	schema?: string;
	ignore?: string[];
	isJson?: boolean;
	isAgent?: boolean;
	cwd?: string;
};

type RuleText = {
	code: string;
	/** What is wrong, as the end of a sentence that starts with the variable */
	problem: (schema: string) => string;
	fix: (key: string, schema: string) => string;
};

const RULES: Record<Exclude<AuditRule, "unreadable-file">, RuleText> = {
	"missing-from-schema": {
		code: PROTOCOL_ERROR_CODES.AUDIT_MISSING_FROM_SCHEMA,
		problem: (schema) => `isn't in ${schema}`,
		fix: (key, schema) => `Add ${key} to ${schema} and read it from env`,
	},
	"server-variable-in-client": {
		code: PROTOCOL_ERROR_CODES.AUDIT_SERVER_VARIABLE_IN_CLIENT,
		problem: () => "is only available on the server",
		fix: (key) => `Read ${key} on the server and pass on what the client needs`,
	},
	"public-secret": {
		code: PROTOCOL_ERROR_CODES.AUDIT_PUBLIC_SECRET,
		problem: () => "looks like a secret, but its prefix makes it public",
		fix: (key) => `Rename ${key} so that it has no public prefix`,
	},
	"direct-access": {
		code: PROTOCOL_ERROR_CODES.AUDIT_DIRECT_ACCESS,
		problem: () => "is read directly, not from env",
		fix: (key) => `Read env.${key} instead`,
	},
	"unused-variable": {
		code: PROTOCOL_ERROR_CODES.AUDIT_UNUSED_VARIABLE,
		problem: () => "is never used",
		fix: (key, schema) => `Remove ${key} from ${schema} if nothing needs it`,
	},
};

/**
 * Use case for checking a project's code against its schema.
 */
export class AuditUseCase {
	/**
	 * Create an AuditUseCase with the ports used to load the schema and read
	 * the project's code.
	 *
	 * @param logger Port for console logging and structured reporting
	 * @param workspace Port for checking filesystem existence
	 * @param scanner Port for detecting schema paths
	 * @param schemaLoader Port for importing and capturing schemas
	 * @param collectFiles Lists the source files in a folder
	 */
	constructor(
		readonly logger: LoggerPort,
		readonly workspace: WorkspacePort,
		readonly scanner: ProjectScannerPort,
		readonly schemaLoader: SchemaLoaderPort,
		private readonly collectFiles: (root: string) => Promise<ProjectFile[]>,
	) {}

	/**
	 * Compare the variables that the code reads with the schema.
	 *
	 * @param input Options and overrides for the audit command
	 * @returns Process exit code (0 without errors, 4 with errors, 2 when the schema can't be loaded)
	 */
	async execute(input: AuditInput): Promise<number> {
		const cwd = input.cwd ?? process.cwd();
		const isJson = Boolean(this.logger.isJson || input.isJson || input.isAgent);

		const loaded = await loadSchema(
			{
				commandId: "audit",
				cwd,
				isJson,
				...(input.schema !== undefined ? { schema: input.schema } : {}),
			},
			this,
		);
		if (!loaded.ok) return loaded.exitCode;
		const { schemaPath, relSchemaPath, keys } = loaded;

		const { findings, fileCount } = auditCode({
			root: cwd,
			files: await this.collectFiles(cwd),
			schemaPath,
			declaredKeys: keys.map(({ name }) => name),
			...(input.ignore ? { ignore: input.ignore } : {}),
		});
		const errors = findings.filter(({ severity }) => severity === "error");
		const warnings = findings.filter(({ severity }) => severity === "warn");
		const exitCode = errors.length > 0 ? 4 : 0;

		if (isJson) {
			const diagnostics = [...errors, ...warnings].map((finding) =>
				toDiagnostic(finding, relSchemaPath),
			);
			this.logger.reportCompleted({
				ok: true,
				commandId: "audit",
				result: {
					schema: { path: relSchemaPath },
					files: fileCount,
					errors: errors.length,
					warnings: warnings.length,
				},
				exitCode,
				diagnostics,
				nextActions: diagnostics.flatMap(({ nextActions }) => nextActions),
			});
			return exitCode;
		}

		if (errors.length > 0) {
			this.logger.error(formatFindings("error", errors, relSchemaPath));
		}
		if (warnings.length > 0) {
			this.logger.warn(formatFindings("warning", warnings, relSchemaPath));
		}
		if (findings.length === 0) {
			this.logger.success("No issues found — your code matches the schema");
		}
		return exitCode;
	}
}

function describe({ rule, key }: AuditFinding, schema: string): string {
	return rule === "unreadable-file"
		? "couldn't be read because of a syntax error"
		: `${pc.yellow(key)} ${RULES[rule].problem(schema)}`;
}

/**
 * Format findings as a title and one aligned row for each finding.
 */
function formatFindings(
	label: "error" | "warning",
	findings: AuditFinding[],
	schema: string,
): string {
	const title = `${findings.length} ${label}${findings.length === 1 ? "" : "s"}`;
	const rows = findings.map((finding) => ({
		location: finding.line ? `${finding.file}:${finding.line}` : finding.file,
		text: describe(finding, schema),
	}));
	const width = Math.max(...rows.map(({ location }) => location.length));
	const lines = rows.map(
		({ location, text }) => `${location.padEnd(width)}  ${text}`,
	);
	return `${title}\n${indent(lines.join("\n"))}`;
}

function toDiagnostic(finding: AuditFinding, schema: string): Diagnostic {
	const { rule, severity, file, line, key } = finding;
	const where = { path: file, ...(line ? { line } : {}) };
	if (rule === "unreadable-file" || !key) {
		return {
			code: PROTOCOL_ERROR_CODES.AUDIT_UNREADABLE_FILE,
			severity,
			summary: `${file} couldn't be read because of a syntax error`,
			where,
			nextActions: [
				{ kind: "edit-file", label: `Fix the syntax error in ${file}`, where },
			],
		};
	}
	const { code, problem, fix } = RULES[rule];
	return {
		code,
		severity,
		summary: `${key} ${problem(schema)}`,
		where,
		meta: { key },
		nextActions: [{ kind: "edit-file", label: fix(key, schema), where }],
	};
}
