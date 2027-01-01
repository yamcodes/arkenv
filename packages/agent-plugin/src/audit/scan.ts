import path from "node:path";
import {
	collectSourceFiles,
	hasPublicPrefix,
	isPrefixViolation,
	scanSource,
} from "@repo/audit";
import { hasLegacyAmbient, LEGACY_AMBIENT } from "./legacy-ambient";
import type { AuditDiagnostic, AuditReport } from "./types";

/**
 * Audit a project tree for unvalidated env access, secret leaks, prefix
 * violations, and leftover v0 ambient `.d.ts` augmentations.
 *
 * @param root Project root directory
 * @returns Structured diagnostic report
 */
export async function auditProject(root: string): Promise<AuditReport> {
	const files = await collectSourceFiles(root);
	return {
		diagnostics: files.flatMap(({ filePath, source }) =>
			auditSource(root, filePath, source),
		),
	};
}

/**
 * Audit a single source string.
 *
 * @param root Project root used to relativize `file`
 * @param filePath Absolute path of the file
 * @param source File contents
 * @returns Diagnostics for this file
 */
export function auditSource(
	root: string,
	filePath: string,
	source: string,
): AuditDiagnostic[] {
	const file = path.relative(root, filePath) || filePath;
	const diagnostics: AuditDiagnostic[] = [];
	const scan = scanSource(filePath, source);

	if (hasLegacyAmbient(source)) {
		diagnostics.push({
			file,
			...locationOfLegacy(source),
			severity: "error",
			ruleId: "legacy-ambient",
			message:
				'Legacy ambient ProcessEnv / ImportMetaEnv augmentation. v1 uses `import { env } from "./env"` with no `.d.ts` glob.',
			suggestedFix:
				"Delete the ambient augmentation and import `{ env }` from the canonical env module instead.",
		});
	}

	for (const { key, line, character } of scan.schemaKeys) {
		if (!isPrefixViolation(key)) continue;
		diagnostics.push({
			file,
			line,
			character,
			severity: "error",
			ruleId: "prefix-violation",
			message: `Public prefix on secret-looking key '${key}'.`,
			suggestedFix: `Rename '${key}' to a server-only key without NEXT_PUBLIC_, NUXT_PUBLIC_, VITE_, or BUN_PUBLIC_.`,
		});
	}

	for (const { key, via, line, character } of scan.reads) {
		const location = { file, line, character, severity: "error" as const };

		if (key && isPrefixViolation(key)) {
			diagnostics.push({
				...location,
				ruleId: "prefix-violation",
				message: `Public prefix on secret-looking key '${key}'.`,
				suggestedFix: `Move '${key}' to a server-only name without NEXT_PUBLIC_, NUXT_PUBLIC_, VITE_, or BUN_PUBLIC_, and keep it off the client schema.`,
			});
		}

		if (via !== "env" && !scan.isEnvModule) {
			diagnostics.push({
				...location,
				ruleId: "unvalidated-access",
				message: `Unvalidated ${via} access${key ? ` of '${key}'` : ""}. Use the canonical env object.`,
				suggestedFix: key
					? `Replace with \`env.${key}\` after \`import { env } from "./env"\`.`
					: 'Replace with `import { env } from "./env"` and read named keys from `env`.',
			});
		}

		if (scan.isClient && key && !hasPublicPrefix(key) && !scan.isEnvModule) {
			diagnostics.push({
				...location,
				ruleId: "secret-leak",
				message: `Server-only key '${key}' referenced in a client module.`,
				suggestedFix: `Keep '${key}' on the server entry. Expose a public-prefixed key if the client must read it.`,
			});
		}
	}

	return diagnostics;
}

function locationOfLegacy(source: string): { line: number; character: number } {
	const before = source.slice(0, Math.max(source.search(LEGACY_AMBIENT), 0));
	return {
		line: before.split("\n").length,
		character: before.length - before.lastIndexOf("\n"),
	};
}
