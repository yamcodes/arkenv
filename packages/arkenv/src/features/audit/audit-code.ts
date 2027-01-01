import path from "node:path";
import {
	type EnvRead,
	isEnvModule,
	type ProjectFile,
	type SourceScan,
	scanSource,
} from "@repo/audit";
import picomatch from "picomatch";
import {
	hasClientPrefix,
	isNeverPublic,
	isSetByRuntime,
} from "./variable-names";

/**
 * A kind of problem that `arkenv audit` finds.
 */
export type AuditRule =
	/** The code reads a variable that isn't in the schema. */
	| "missing-from-schema"
	/** Client code reads a variable that only exists on the server. */
	| "server-variable-in-client"
	/** A variable has a public prefix, but its name says it's a secret. */
	| "public-secret"
	/** The code reads a variable from the runtime instead of from `env`. */
	| "direct-access"
	/** Nothing reads a variable that is in the schema. */
	| "unused-variable"
	/** The file has a syntax error, so it wasn't checked. */
	| "unreadable-file";

export type AuditFinding = {
	rule: AuditRule;
	severity: "error" | "warn";
	/** Path relative to the audited folder, with forward slashes */
	file: string;
	line?: number;
	/** Name of the variable, when the finding is about one */
	key?: string;
};

type AuditInput = {
	root: string;
	files: ProjectFile[];
	/** Absolute path to the schema module */
	schemaPath: string;
	/** Variables that the schema declares */
	declaredKeys: string[];
	/** Globs of files that shouldn't produce findings */
	ignore?: string[];
};

type AuditResult = {
	findings: AuditFinding[];
	/** Number of files that were scanned */
	fileCount: number;
};

/**
 * Tests and tool configuration often read or set raw variables on purpose, and
 * some run before `env.ts` can be imported.
 */
const DEFAULT_IGNORE = [
	"**/*.{test,spec,cy}.*",
	"**/{test,tests,e2e,__tests__,__mocks__}/**",
	"**/*.config.*",
];

/**
 * Compare the variables that a project's code reads with its schema.
 *
 * Ignored files don't produce findings, but the variables they read still
 * count as used.
 *
 * @param input The files to scan and the schema to compare them with
 * @returns The findings, sorted by file and line
 */
export function auditCode({
	root,
	files,
	schemaPath,
	declaredKeys,
	ignore = [],
}: AuditInput): AuditResult {
	const isIgnored = createIgnore(ignore);
	const scanned = files
		.filter(({ filePath }) => !/\.d\.[cm]?ts$/.test(filePath))
		.map(({ filePath, source }) => ({
			filePath,
			file: toPosix(path.relative(root, filePath)),
			scan: scanSource(filePath, source, { schemaPath }),
		}));

	// The two-module recipe has a second schema, which wasn't loaded.
	const declared = new Set([
		...declaredKeys,
		...scanned
			.filter(({ filePath }) => isEnvModule(filePath))
			.flatMap(({ scan }) => scan.schemaKeys.map(({ key }) => key)),
	]);
	const exposed = new Set(scanned.flatMap(({ scan }) => scan.exposedKeys));

	const findings: AuditFinding[] = [];
	for (const { file, scan } of scanned) {
		if (isIgnored(file)) continue;
		if (scan.parseError) {
			findings.push({ rule: "unreadable-file", severity: "warn", file });
		}
		if (scan.isEnvModule) continue;
		for (const read of scan.reads) {
			const finding = auditRead(read, scan, declared, exposed);
			if (finding) findings.push({ ...finding, file, line: read.line });
		}
	}

	const schema = scanned.find(
		({ filePath }) => path.resolve(filePath) === path.resolve(schemaPath),
	);
	const schemaFile = toPosix(path.relative(root, schemaPath));
	const inSchema = (key: string) => {
		const line = schema?.scan.schemaKeys.find((k) => k.key === key)?.line;
		return { file: schemaFile, key, ...(line ? { line } : {}) };
	};

	const read = new Set(
		scanned.flatMap(({ scan }) =>
			scan.reads
				.filter(({ via, isWrite }) => {
					// `runtimeEnv` in a schema passes a value on without using it.
					const isMapping = scan.isEnvModule && via !== "env";
					return !isWrite && !isMapping;
				})
				.map(({ key }) => key),
		),
	);
	const canSeeAllReads = scanned.every(
		({ scan }) => !scan.usesWholeEnv && !scan.parseError,
	);
	for (const key of declaredKeys) {
		if (isNeverPublic(key)) {
			findings.push({
				rule: "public-secret",
				severity: "error",
				...inSchema(key),
			});
		} else if (canSeeAllReads && !read.has(key) && !isSetByRuntime(key)) {
			findings.push({
				rule: "unused-variable",
				severity: "warn",
				...inSchema(key),
			});
		}
	}

	return { findings: findings.sort(byLocation), fileCount: scanned.length };
}

function auditRead(
	{ key, via, isWrite }: EnvRead,
	{ isClient }: SourceScan,
	declared: Set<string>,
	exposed: Set<string>,
): Pick<AuditFinding, "rule" | "severity" | "key"> | undefined {
	if (!key || isWrite || isSetByRuntime(key, via)) return undefined;

	if (isClient && !hasClientPrefix(key) && !exposed.has(key)) {
		return { rule: "server-variable-in-client", severity: "error", key };
	}
	// TypeScript already reports names that `env` doesn't have.
	if (via === "env") return undefined;
	if (declared.has(key)) {
		return { rule: "direct-access", severity: "warn", key };
	}
	return {
		rule: isNeverPublic(key) ? "public-secret" : "missing-from-schema",
		severity: "error",
		key,
	};
}

/**
 * Build a test for ignored files. A folder name covers everything inside it.
 */
function createIgnore(globs: string[]): (file: string) => boolean {
	const patterns = globs
		.map((glob) => toPosix(glob).replace(/^\.\//, "").replace(/\/$/, ""))
		.flatMap((glob) => [glob, `${glob}/**`]);
	return picomatch([...DEFAULT_IGNORE, ...patterns], { dot: true });
}

function toPosix(filePath: string): string {
	return path.sep === "\\" ? filePath.replace(/\\/g, "/") : filePath;
}

function byLocation(a: AuditFinding, b: AuditFinding): number {
	return a.file.localeCompare(b.file) || (a.line ?? 0) - (b.line ?? 0);
}
