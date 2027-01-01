import path from "node:path";
import { type ParserPlugin, parse } from "@babel/parser";
import { isClientFile, isEnvModule } from "./rules";
import { type CodeBlock, splitSource } from "./split-source";

/**
 * Where a read gets its value: straight from the runtime, or from the
 * validated `env` object.
 */
export type EnvReadSource =
	| "process.env"
	| "import.meta.env"
	| "Bun.env"
	| "env";

/**
 * One place that reads an environment variable.
 */
export type EnvRead = {
	/**
	 * Variable name, or `undefined` when the code doesn't name one, such as
	 * `process.env[name]` or `{ ...process.env }`.
	 */
	key: string | undefined;
	via: EnvReadSource;
	/** 1-based line */
	line: number;
	/** 1-based column */
	character: number;
	/** Set when the code assigns or deletes the variable instead of reading it. */
	isWrite?: true;
};

/**
 * A property in an env module that is named like an environment variable.
 */
export type SchemaKey = {
	key: string;
	line: number;
	character: number;
};

/**
 * What one file does with environment variables.
 */
export type SourceScan = {
	reads: EnvRead[];
	/** Keys written in the file's object literals. Only filled for env modules. */
	schemaKeys: SchemaKey[];
	/** Names in `exposeToClient`. Only filled for env modules. */
	exposedKeys: string[];
	isEnvModule: boolean;
	isClient: boolean;
	/**
	 * True when the whole `env` object leaves the file or is used without a
	 * name, so its reads can't be listed.
	 */
	usesWholeEnv: boolean;
	/** Set when the file can't be parsed. */
	parseError?: string;
};

type ScanOptions = {
	/** Absolute path to the schema module, when it isn't a file named `env` */
	schemaPath?: string;
};

// Babel's node types would need `@babel/types`, and the walk is generic anyway.
type AstNode = { type: string; [key: string]: any };

type FileContext = {
	scan: SourceScan;
	/** Local names of the validated `env` object */
	envNames: Set<string>;
	/** Local names of the runtime's raw env, such as `env` from `node:process` */
	rawNames: Map<string, EnvReadSource>;
	block: CodeBlock;
};

const RAW_ENV_MODULES: Record<string, EnvReadSource> = {
	process: "process.env",
	"node:process": "process.env",
	bun: "Bun.env",
};

const VARIABLE_NAME = /^[A-Z][A-Z0-9_]*$/;
const SCRIPT_EXTENSION = /\.[cm]?[jt]sx?$/;

/**
 * List the environment variables that a source file reads.
 *
 * @param filePath Path of the file, used for its extension and to resolve imports
 * @param source File contents
 * @param options Location of a schema that isn't in a file named `env`
 * @returns The reads and the file's role in the project
 */
export function scanSource(
	filePath: string,
	source: string,
	options: ScanOptions = {},
): SourceScan {
	const { schemaPath } = options;
	const scan: SourceScan = {
		reads: [],
		schemaKeys: [],
		exposedKeys: [],
		isEnvModule: isEnvModule(filePath) || isSamePath(filePath, schemaPath),
		isClient: isClientFile(filePath, source),
		usesWholeEnv: false,
	};

	const { blocks, template } = splitSource(filePath, source);
	const envNames = new Set<string>();
	const rawNames = new Map<string, EnvReadSource>();
	if (scan.isEnvModule) envNames.add("env");

	for (const block of blocks) {
		let program: AstNode;
		try {
			program = parse(block.code, {
				sourceType: "module",
				errorRecovery: true,
				allowReturnOutsideFunction: true,
				startLine: block.startLine,
				plugins: parserPlugins(block.language),
			}).program;
		} catch (error) {
			scan.parseError = error instanceof Error ? error.message : String(error);
			continue;
		}

		if (hasUseClient(program)) scan.isClient = true;
		const context: FileContext = { scan, envNames, rawNames, block };
		for (const statement of program.body as AstNode[]) {
			collectImports(statement, filePath, schemaPath, context);
		}
		visit(program, undefined, context);
	}

	if (template) scanTemplate(template, scan, envNames);
	return scan;
}

function parserPlugins(language: CodeBlock["language"]): ParserPlugin[] {
	// `decorators-legacy` also parses parameter decorators, as in NestJS.
	const plugins: ParserPlugin[] = ["decorators-legacy"];
	if (language !== "ts") plugins.push("jsx");
	if (language === "ts" || language === "tsx") plugins.push("typescript");
	return plugins;
}

function hasUseClient(program: AstNode): boolean {
	return program.directives.some(
		(directive: AstNode) => directive.value.value === "use client",
	);
}

function stripScriptExtension(filePath: string): string {
	return filePath.replace(SCRIPT_EXTENSION, "");
}

function isSamePath(filePath: string, other: string | undefined): boolean {
	return other !== undefined && path.resolve(filePath) === path.resolve(other);
}

/**
 * Tell whether an import points to the env module.
 *
 * An alias such as `@/env` or `@repo/env` can't be resolved from here, so it
 * matches by the last part of its path.
 */
function isEnvSpecifier(
	specifier: string,
	filePath: string,
	schemaPath: string | undefined,
): boolean {
	const target = stripScriptExtension(specifier);
	if (/(?:^|\/)env(?:\/(?:client|server))?$/.test(target)) return true;
	if (!schemaPath) return false;
	const schema = stripScriptExtension(schemaPath);
	return target.startsWith(".")
		? path.resolve(path.dirname(filePath), target) === path.resolve(schema)
		: path.posix.basename(target) === path.basename(schema);
}

/**
 * Names in PascalCase are types or schemas, not the `env` object.
 */
function isTypeName(name: string | undefined): boolean {
	return name !== undefined && /^[A-Z]/.test(name);
}

function collectImports(
	statement: AstNode,
	filePath: string,
	schemaPath: string | undefined,
	{ scan, envNames, rawNames }: FileContext,
): void {
	const specifier: unknown = statement.source?.value;
	if (typeof specifier !== "string") return;
	const isTypeOnly =
		statement.importKind === "type" || statement.exportKind === "type";
	if (isTypeOnly) return;

	const rawSource = RAW_ENV_MODULES[specifier];
	const isEnv = isEnvSpecifier(specifier, filePath, schemaPath);
	if (!rawSource && !isEnv) return;

	if (statement.type !== "ImportDeclaration") {
		// `export { env } from "./env"` hands the object to files we can't follow.
		const names: AstNode[] | undefined = statement.specifiers;
		const isValue = ({ exportKind, local }: AstNode) =>
			exportKind !== "type" && !isTypeName(local?.name);
		if (isEnv && (!names || names.some(isValue))) scan.usesWholeEnv = true;
		return;
	}

	for (const item of statement.specifiers as AstNode[]) {
		if (item.importKind === "type") continue;
		const local: string = item.local.name;
		const imported: string | undefined =
			item.imported?.name ?? item.imported?.value;
		if (rawSource) {
			if (imported === "env") rawNames.set(local, rawSource);
		} else if (item.type === "ImportNamespaceSpecifier") {
			scan.usesWholeEnv = true;
		} else if (!isTypeName(imported)) {
			envNames.add(local);
		}
	}
}

/**
 * Remove wrappers that don't change the value, such as `env!` and `env as Env`.
 */
function unwrap(node: AstNode | null | undefined): AstNode | undefined {
	let current = node ?? undefined;
	while (
		current &&
		/^(?:TSAsExpression|TSSatisfiesExpression|TSNonNullExpression|TSTypeAssertion|ParenthesizedExpression)$/.test(
			current.type,
		)
	) {
		current = current.expression;
	}
	return current;
}

function isMember(node: AstNode): boolean {
	return (
		node.type === "MemberExpression" || node.type === "OptionalMemberExpression"
	);
}

/**
 * Tell which env object an expression refers to, if any.
 */
function envObject(
	expression: AstNode | null | undefined,
	{ envNames, rawNames }: FileContext,
): EnvReadSource | undefined {
	const node = unwrap(expression);
	if (!node) return undefined;
	if (node.type === "Identifier") {
		return (
			rawNames.get(node.name) ?? (envNames.has(node.name) ? "env" : undefined)
		);
	}
	if (!isMember(node) || node.computed || node.property.name !== "env") {
		return undefined;
	}
	const owner = unwrap(node.object);
	if (owner?.type === "MetaProperty") return "import.meta.env";
	if (owner?.type !== "Identifier") return undefined;
	if (owner.name === "process") return "process.env";
	return owner.name === "Bun" ? "Bun.env" : undefined;
}

function memberKey(node: AstNode): string | undefined {
	const { property, computed } = node;
	if (!computed) return property.name;
	if (property.type === "StringLiteral") return property.value;
	if (
		property.type === "TemplateLiteral" &&
		property.expressions.length === 0
	) {
		return property.quasis[0].value.cooked;
	}
	return undefined;
}

function propertyKey(property: AstNode): string | undefined {
	if (property.computed) return undefined;
	return property.key?.name ?? property.key?.value;
}

function addRead(
	{ scan, block }: FileContext,
	node: AstNode,
	via: EnvReadSource,
	key: string | undefined,
	isWrite = false,
): void {
	const { line, column } = node.loc.start;
	scan.reads.push({
		key,
		via,
		line,
		character: column + 1 + (line === block.startLine ? block.startColumn : 0),
		...(isWrite ? { isWrite: true as const } : {}),
	});
	if (via === "env" && key === undefined) scan.usesWholeEnv = true;
}

function visit(
	node: AstNode,
	parent: AstNode | undefined,
	context: FileContext,
): void {
	const { scan } = context;

	// Types don't read anything: `typeof env` only describes the object.
	if (node.type === "TSTypeQuery" || node.type === "ImportDeclaration") return;

	if (scan.isEnvModule && node.type === "ObjectProperty") {
		collectSchemaKey(node, context);
	}

	if (isMember(node)) {
		const via = envObject(node.object, context);
		if (via) {
			const isWrite =
				(parent?.type === "AssignmentExpression" &&
					parent.operator === "=" &&
					parent.left === node) ||
				(parent?.type === "UnaryExpression" && parent.operator === "delete");
			addRead(context, node, via, memberKey(node), isWrite);
			if (node.computed) visit(node.property, node, context);
			return;
		}
	}

	if (node.type === "VariableDeclarator" && node.id.type === "ObjectPattern") {
		const via = envObject(node.init, context);
		if (via) {
			for (const property of node.id.properties as AstNode[]) {
				const isNamed = property.type === "ObjectProperty";
				addRead(
					context,
					property,
					via,
					isNamed ? propertyKey(property) : undefined,
				);
				if (isNamed) visit(property.value, property, context);
			}
			return;
		}
	}

	const whole = isNameOnly(node, parent, scan)
		? undefined
		: envObject(node, context);
	if (whole) {
		addRead(context, node, whole, undefined);
		return;
	}

	if (loadsEnvModule(node)) scan.usesWholeEnv = true;

	for (const [property, child] of Object.entries(node)) {
		if (property === "loc" || property.endsWith("omments")) continue;
		// A plain `a.env` or `{ env: 1 }` only names a property.
		const isPlainName =
			!node.computed &&
			((isMember(node) && property === "property") || property === "key");
		if (isPlainName) continue;
		for (const item of Array.isArray(child) ? child : [child]) {
			if (typeof item?.type === "string") visit(item, node, context);
		}
	}
}

/**
 * Tell whether an identifier declares or exports a name instead of using it.
 */
function isNameOnly(
	node: AstNode,
	parent: AstNode | undefined,
	scan: SourceScan,
): boolean {
	if (node.type !== "Identifier" || !parent) return false;
	if (parent.type === "VariableDeclarator" && parent.id === node) return true;
	if (
		/^(?:TSQualifiedName|TSPropertySignature|LabeledStatement)$/.test(
			parent.type,
		)
	) {
		return true;
	}
	return (
		scan.isEnvModule &&
		(parent.type === "ExportSpecifier" ||
			parent.type === "ExportDefaultDeclaration")
	);
}

function loadsEnvModule(node: AstNode): boolean {
	const isImport =
		node.type === "ImportExpression" ||
		(node.type === "CallExpression" &&
			(node.callee.type === "Import" || node.callee.name === "require"));
	if (!isImport) return false;
	const specifier = (node.source ?? node.arguments?.[0])?.value;
	return (
		typeof specifier === "string" && isEnvSpecifier(specifier, "", undefined)
	);
}

function collectSchemaKey(property: AstNode, { scan }: FileContext): void {
	const key = propertyKey(property);
	if (key === "exposeToClient") {
		for (const element of property.value.elements ?? []) {
			if (element?.type === "StringLiteral")
				scan.exposedKeys.push(element.value);
		}
	} else if (key && VARIABLE_NAME.test(key)) {
		const { line, column } = property.loc.start;
		scan.schemaKeys.push({ key, line, character: column + 1 });
	}
}

/**
 * Find reads in the markup of a Vue, Svelte or Astro file.
 *
 * Each framework has its own expression syntax, so this matches text.
 */
function scanTemplate(
	template: string,
	scan: SourceScan,
	envNames: Set<string>,
): void {
	const names = [...envNames].map((name) => name.replace(/\$/g, "\\$&"));
	const objects = ["process\\.env", "import\\.meta\\.env", ...names].join("|");
	const pattern = new RegExp(
		`(?<![\\w$.])(${objects})(?![\\w$])(?:(?:\\?)?\\.([A-Za-z_]\\w*))?`,
		"g",
	);
	for (const match of template.matchAll(pattern)) {
		const [, object, key] = match;
		const isRaw = object === "process.env" || object === "import.meta.env";
		// Without a name it may be plain text, so it only counts for `env`.
		if (!key) {
			if (!isRaw) scan.usesWholeEnv = true;
			continue;
		}
		const before = template.slice(0, match.index);
		scan.reads.push({
			key,
			via: isRaw ? object : "env",
			line: before.split("\n").length,
			character: match.index - before.lastIndexOf("\n"),
		});
	}
}
