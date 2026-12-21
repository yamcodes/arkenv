import path from "node:path";
import {
	isElementAccessExpression,
	isIdentifier,
	isImportDeclaration,
	isMetaProperty,
	isNamedImports,
	isNoSubstitutionTemplateLiteral,
	isPropertyAccessExpression,
	isPropertyAssignment,
	isShorthandPropertyAssignment,
	isStringLiteral,
	type Node,
	type SourceFile,
	SyntaxKind,
} from "typescript/ast";
import { API, ScriptKind } from "typescript/sync";
import {
	hasLegacyAmbient,
	hasPublicPrefix,
	isClientFile,
	isEnvModule,
	isPrefixViolation,
} from "./rules";
import type { AuditDiagnostic, AuditReport } from "./types";
import { collectSourceFiles } from "./walk";

/**
 * Audit a project tree for unvalidated env access, secret leaks, prefix
 * violations, and leftover v0 ambient `.d.ts` augmentations.
 *
 * @param root Project root directory
 * @returns Structured diagnostic report
 */
export async function auditProject(root: string): Promise<AuditReport> {
	const files = await collectSourceFiles(root);
	if (files.length === 0) return { diagnostics: [] };

	const api = new API();
	try {
		const diagnostics: AuditDiagnostic[] = [];
		for (const file of files) {
			diagnostics.push(
				...withParsedSourceFile(api, file.filePath, file.source, (parsed) =>
					auditParsed(root, file.filePath, file.source, parsed),
				),
			);
		}
		return { diagnostics };
	} finally {
		api.close();
	}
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
	const api = new API();
	try {
		return withParsedSourceFile(api, filePath, source, (parsed) =>
			auditParsed(root, filePath, source, parsed),
		);
	} finally {
		api.close();
	}
}

/**
 * Audit one already-parsed source file.
 *
 * @param root Project root used to relativize `file`
 * @param filePath Absolute path of the file
 * @param source File contents
 * @param sf Parsed syntax tree for `source`
 * @returns Diagnostics for this file
 */
function auditParsed(
	root: string,
	filePath: string,
	source: string,
	sf: SourceFile,
): AuditDiagnostic[] {
	const relative = path.relative(root, filePath) || filePath;
	const diagnostics: AuditDiagnostic[] = [];
	const envModule = isEnvModule(filePath);
	const client = isClientFile(filePath, source);
	const envImport = hasCanonicalEnvImport(sf);

	if (hasLegacyAmbient(source)) {
		const loc = locationOfLegacy(sf, source);
		diagnostics.push({
			file: relative,
			line: loc.line,
			character: loc.character,
			severity: "error",
			ruleId: "legacy-ambient",
			message:
				'Legacy ambient ProcessEnv / ImportMetaEnv augmentation. v1 uses `import { env } from "./env"` with no `.d.ts` glob.',
			suggestedFix:
				"Delete the ambient augmentation and import `{ env }` from the canonical env module instead.",
		});
	}

	const visit = (node: Node, parent: Node | undefined): void => {
		if (envModule) {
			const schemaKey = objectLiteralEnvKey(node);
			if (schemaKey && isPrefixViolation(schemaKey)) {
				const { line, character } = sf.getLineAndCharacterOfPosition(
					node.getStart(),
				);
				diagnostics.push({
					file: relative,
					line: line + 1,
					character: character + 1,
					severity: "error",
					ruleId: "prefix-violation",
					message: `Public prefix on secret-looking key '${schemaKey}'.`,
					suggestedFix: `Rename '${schemaKey}' to a server-only key without NEXT_PUBLIC_, NUXT_PUBLIC_, VITE_, or BUN_PUBLIC_.`,
				});
			}
		}

		const envAccess = readEnvAccess(node, parent);
		if (envAccess) {
			const { key, via, pos } = envAccess;
			const { line, character } = sf.getLineAndCharacterOfPosition(pos);
			const loc = { line: line + 1, character: character + 1 };

			if (key && isPrefixViolation(key)) {
				diagnostics.push({
					file: relative,
					...loc,
					severity: "error",
					ruleId: "prefix-violation",
					message: `Public prefix on secret-looking key '${key}'.`,
					suggestedFix: `Move '${key}' to a server-only name without NEXT_PUBLIC_, NUXT_PUBLIC_, VITE_, or BUN_PUBLIC_, and keep it off the client schema.`,
				});
			}

			if (via !== "env" && !envModule) {
				diagnostics.push({
					file: relative,
					...loc,
					severity: "error",
					ruleId: "unvalidated-access",
					message: `Unvalidated ${via} access${key ? ` of '${key}'` : ""}. Use the canonical env object.`,
					suggestedFix: key
						? `Replace with \`env.${key}\` after \`import { env } from "./env"\`.`
						: 'Replace with `import { env } from "./env"` and read named keys from `env`.',
				});
			}

			if (
				client &&
				key &&
				!hasPublicPrefix(key) &&
				!envModule &&
				(via !== "env" || envImport)
			) {
				diagnostics.push({
					file: relative,
					...loc,
					severity: "error",
					ruleId: "secret-leak",
					message: `Server-only key '${key}' referenced in a client module.`,
					suggestedFix: `Keep '${key}' on the server entry. Expose a public-prefixed key if the client must read it.`,
				});
			}
		}
		node.forEachChild((child) => visit(child, node));
	};

	visit(sf, undefined);
	return diagnostics;
}

type EnvVia = "process.env" | "import.meta.env" | "env";

type EnvAccess = {
	key: string | undefined;
	via: EnvVia;
	pos: number;
};

function objectLiteralEnvKey(node: Node): string | undefined {
	if (!isPropertyAssignment(node) && !isShorthandPropertyAssignment(node)) {
		return undefined;
	}
	const name = node.name;
	if (isIdentifier(name) || isStringLiteral(name)) {
		return name.text;
	}
	return undefined;
}

function isWrapperAccess(parent: Node | undefined, node: Node): boolean {
	if (!parent) return false;
	if (isPropertyAccessExpression(parent) && parent.expression === node) {
		return true;
	}
	if (isElementAccessExpression(parent) && parent.expression === node) {
		return true;
	}
	return false;
}

function readEnvAccess(
	node: Node,
	parent: Node | undefined,
): EnvAccess | undefined {
	if (isPropertyAccessExpression(node)) {
		if (isProcessEnvExpr(node.expression)) {
			return {
				key: node.name.text,
				via: "process.env",
				pos: node.getStart(),
			};
		}
		if (isImportMetaEnvExpr(node.expression)) {
			return {
				key: node.name.text,
				via: "import.meta.env",
				pos: node.getStart(),
			};
		}
		if (isIdentifier(node.expression) && node.expression.text === "env") {
			return { key: node.name.text, via: "env", pos: node.getStart() };
		}
	}

	if (isElementAccessExpression(node)) {
		const key = stringLiteralKey(node.argumentExpression);
		if (isProcessEnvExpr(node.expression)) {
			return { key, via: "process.env", pos: node.getStart() };
		}
		if (isImportMetaEnvExpr(node.expression)) {
			return { key, via: "import.meta.env", pos: node.getStart() };
		}
		if (isIdentifier(node.expression) && node.expression.text === "env") {
			return { key, via: "env", pos: node.getStart() };
		}
	}

	if (isProcessEnvExpr(node) && !isWrapperAccess(parent, node)) {
		return { key: undefined, via: "process.env", pos: node.getStart() };
	}
	if (isImportMetaEnvExpr(node) && !isWrapperAccess(parent, node)) {
		return { key: undefined, via: "import.meta.env", pos: node.getStart() };
	}

	return undefined;
}

function isProcessEnvExpr(node: Node): boolean {
	return (
		isPropertyAccessExpression(node) &&
		isIdentifier(node.expression) &&
		node.expression.text === "process" &&
		node.name.text === "env"
	);
}

function isImportMetaEnvExpr(node: Node): boolean {
	return (
		isPropertyAccessExpression(node) &&
		isMetaProperty(node.expression) &&
		node.expression.keywordToken === SyntaxKind.ImportKeyword &&
		node.expression.name.text === "meta" &&
		node.name.text === "env"
	);
}

function stringLiteralKey(node: Node | undefined): string | undefined {
	if (!node) return undefined;
	if (isStringLiteral(node) || isNoSubstitutionTemplateLiteral(node)) {
		return node.text;
	}
	return undefined;
}

function hasCanonicalEnvImport(sf: SourceFile): boolean {
	for (const stmt of sf.statements) {
		if (!isImportDeclaration(stmt) || !stmt.importClause) continue;
		const spec = stmt.moduleSpecifier;
		if (!isStringLiteral(spec)) continue;
		if (!/env(?:\/(?:client|server))?$/.test(spec.text.replace(/\\/g, "/"))) {
			continue;
		}
		const named = stmt.importClause.namedBindings;
		if (named && isNamedImports(named)) {
			if (named.elements.some((el) => el.name.text === "env")) return true;
		}
		if (stmt.importClause.name?.text === "env") return true;
	}
	return false;
}

/**
 * Parse source text with the TypeScript 7.1 sync API and run `visit` on the tree.
 *
 * @param api Open sync API client
 * @param filePath Absolute path used as the virtual file name
 * @param source File contents
 * @param visit Callback that reads the parsed source file
 * @returns The callback result
 */
function withParsedSourceFile<T>(
	api: API,
	filePath: string,
	source: string,
	visit: (sf: SourceFile) => T,
): T {
	const compilerPath = toCompilerPath(filePath);
	const retained = api.createSourceFile(compilerPath, source, {
		scriptKind: scriptKindFor(compilerPath),
	});
	try {
		return visit(retained.sourceFile);
	} finally {
		retained.dispose();
	}
}

/**
 * Normalize a file path for the TypeScript sync API.
 *
 * `createSourceFile` still rejects Windows `path.join("/repo", "src/app.ts")`
 * (`\repo\src\app.ts`). Forward slashes are required.
 *
 * @param filePath Absolute or root-relative file path
 * @returns Path with forward slashes
 */
function toCompilerPath(filePath: string): string {
	return filePath.replace(/\\/g, "/");
}

/**
 * Choose a TypeScript script kind from a source path.
 *
 * @param filePath Source file path
 * @returns Script kind for the TypeScript parser
 */
function scriptKindFor(filePath: string): ScriptKind {
	if (filePath.endsWith(".tsx")) return ScriptKind.TSX;
	if (filePath.endsWith(".jsx")) return ScriptKind.JSX;
	if (
		filePath.endsWith(".js") ||
		filePath.endsWith(".mjs") ||
		filePath.endsWith(".cjs")
	) {
		return ScriptKind.JS;
	}
	return ScriptKind.TS;
}

function locationOfLegacy(
	sf: SourceFile,
	source: string,
): { line: number; character: number } {
	const idx = Math.max(
		source.search(
			/ProcessEnvAugmented|ImportMetaEnvAugmented|interface\s+ProcessEnv|interface\s+ImportMetaEnv/,
		),
		0,
	);
	const { line, character } = sf.getLineAndCharacterOfPosition(idx);
	return { line: line + 1, character: character + 1 };
}
