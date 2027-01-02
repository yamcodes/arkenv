import { jsonSchemaFallback } from "@repo/utils";

/** The name the rewritten module gives ArkEnv's keywords. */
export const SCOPE = "__arkenvScope";
const FALLBACK = "__arkenvFallback";
const ERRORS = "__arkenvErrors";
const SCHEMA = "__arkenvSchema";

/**
 * ArkEnv's keywords, from `@repo/scope`, and how `@arkenv/core` writes a JSON
 * Schema, on one line so that later ones keep their numbers.
 *
 * They're written into the module, and not imported, because ArkType's compiler
 * leaves a check that an imported scope was compiled too.
 */
const PRELUDE = [
	`import { ArkErrors as ${ERRORS}, scope as ${SCOPE}Of, type as ${SCOPE}Type } from "arktype";`,
	`const ${SCOPE} = ${SCOPE}Of({`,
	`string: ${SCOPE}Type.module({ ...${SCOPE}Type.keywords.string, host: ${SCOPE}Type("string.ip | 'localhost'") }),`,
	`number: ${SCOPE}Type.module({ ...${SCOPE}Type.keywords.number, port: ${SCOPE}Type("0 <= number.integer <= 65535") })`,
	"});",
	`const ${FALLBACK} = ${String(jsonSchemaFallback).replace(/\s+/g, " ")}; `,
].join(" ");

/** The module a precompiled program loads in place of each public one. */
const REDIRECTS: Record<string, string> = {
	"@arkenv/core": "@arkenv/core/precompiled",
	"@arkenv/core/safe": "@arkenv/core/precompiled/safe",
};

type AnyNode = { type: string; start: number; end: number } & Record<
	string,
	// biome-ignore lint/suspicious/noExplicitAny: nodes are read by key as the tree is walked
	any
>;

/** The parts of `magic-string` this uses. */
type Editor = {
	appendLeft: (index: number, text: string) => void;
	prependRight: (index: number, text: string) => void;
	move: (start: number, end: number, index: number) => void;
	update: (start: number, end: number, text: string) => void;
	toString: () => string;
	/** For each line written, the source position of each part of it that moved. */
	generateDecodedMap: (options: { hires: boolean }) => {
		mappings: (
			| [column: number]
			| [column: number, source: number, line: number, column: number]
		)[][];
	};
};

/** `magic-string` and `oxc-parser`, which `@ark/aot` depends on. */
export type RewriteTools = {
	MagicString: new (code: string) => Editor;
	parseSync: (
		file: string,
		code: string,
	) => {
		program: unknown;
		errors: { message: string; labels: { start: number }[] }[];
	};
};

/** What `rewrite` returns. */
type Rewritten = {
	/** The module's new source. */
	code: string;
	/** Find the source line of an offset in the new source. */
	lineAt: (offset: number) => number | undefined;
};

/** TypeScript nodes that hold a value. Every other one holds only types. */
const VALUE_TS_NODES = new Set([
	"TSAsExpression",
	"TSSatisfiesExpression",
	"TSNonNullExpression",
	"TSTypeAssertion",
	"TSInstantiationExpression",
	"TSExportAssignment",
]);

const isNode = (value: unknown): value is AnyNode =>
	typeof (value as AnyNode | null)?.type === "string";

/**
 * List the nodes directly under a node, leaving out types and plain names, such
 * as the `type` in `a.type` or `{ type: 1 }`.
 */
function childrenOf(node: AnyNode): AnyNode[] {
	const children: AnyNode[] = [];
	for (const [key, value] of Object.entries(node)) {
		const isPlainName =
			(key === "property" || key === "key") &&
			!node.computed &&
			value?.type === "Identifier";
		if (isPlainName) continue;
		for (const child of Array.isArray(value) ? value : [value]) {
			if (!isNode(child)) continue;
			if (child.type.startsWith("TS") && !VALUE_TS_NODES.has(child.type))
				continue;
			children.push(child);
		}
	}
	return children;
}

/**
 * Find the expression under a node that runs later than the statement around
 * it, or not at all. A schema there can use types declared further down, so it
 * can't move out.
 */
function lazyExpressionOf(node: AnyNode): AnyNode | undefined {
	if (node.type === "ArrowFunctionExpression") {
		return node.body.type === "BlockStatement" ? undefined : node.body;
	}
	if (node.type === "PropertyDefinition") return node.value ?? undefined;
	if (node.type === "AssignmentPattern") return node.right;
	return undefined;
}

/**
 * Read the `onUndeclaredKey` option, which is compiled into the validator.
 *
 * @returns The option's value, or `undefined` if the build can't read it
 */
function readUndeclaredKey(config: AnyNode | undefined): string | undefined {
	if (!config) return "delete";
	let object = config;
	while (VALUE_TS_NODES.has(object.type)) object = object.expression;
	if (object.type !== "ObjectExpression") return undefined;
	let result: string | undefined = "delete";
	for (const property of object.properties) {
		if (property.type === "SpreadElement" || property.computed) {
			return undefined;
		}
		if ((property.key.name ?? property.key.value) !== "onUndeclaredKey")
			continue;
		result =
			property.value.type === "Literal" ? property.value.value : undefined;
	}
	return result;
}

/**
 * Rewrite an `env.ts` that imports `@arkenv/core` so ArkType's compiler can
 * precompile its schemas.
 *
 * The compiler replaces only expressions whose value is a type, and
 * `arkenv({ PORT: "number.port" })` is the parsed environment. So each schema
 * moves to a `type()` call of its own, ahead of the statement that holds it:
 *
 * ```ts
 * const __arkenvSchema0 = __arkenvScope.type({ PORT: "number.port" }).onUndeclaredKey("delete"); export const env = arkenv(__arkenvSchema0, __arkenvSchema0.in.toJsonSchema(...), __arkenvErrors);
 * ```
 *
 * @param code The module's source
 * @param file The module's path
 * @param tools The parser and editor to use
 * @returns The rewritten module and where its parts come from, or `undefined` if it doesn't use `@arkenv/core`
 * @throws An error naming the place that can't be precompiled
 */
export function rewrite(
	code: string,
	file: string,
	{ MagicString, parseSync }: RewriteTools,
): Rewritten | undefined {
	if (!code.includes("@arkenv/core")) return undefined;
	const { program, errors } = parseSync(file, code);
	const fail = (node: { start: number }, message: string): never => {
		const line = code.slice(0, node.start).split("\n").length;
		throw new Error(`${file}:${line} ${message}`);
	};
	const [syntaxError] = errors;
	if (syntaxError) {
		fail(
			syntaxError.labels[0] ?? { start: 0 },
			`has a syntax error: ${syntaxError.message}`,
		);
	}

	const output = new MagicString(code);

	const arkenvNames = new Set<string>();
	const typeNames = new Set<string>();
	const root = program as AnyNode;
	const body: AnyNode[] = root.body;
	let isRedirected = false;

	for (const statement of body) {
		const redirect = REDIRECTS[statement.source?.value];
		if (!redirect) continue;
		if (statement.importKind === "type" || statement.exportKind === "type")
			continue;
		if (statement.type !== "ImportDeclaration") {
			fail(
				statement,
				"re-exports @arkenv/core, so the build can't see where it's used. Import from @arkenv/core where you use it instead.",
			);
		}
		isRedirected = true;
		output.update(
			statement.source.start,
			statement.source.end,
			JSON.stringify(redirect),
		);
		const values = statement.specifiers.filter(
			(specifier: AnyNode) => specifier.importKind !== "type",
		);
		for (const specifier of values) {
			if (specifier.type === "ImportNamespaceSpecifier") {
				fail(
					specifier,
					"imports @arkenv/core as a namespace. Import `arkenv` or `type` by name instead.",
				);
			}
			const imported = specifier.imported?.name ?? "default";
			if (imported === "default" || imported === "arkenv")
				arkenvNames.add(specifier.local.name);
			if (imported === "type") typeNames.add(specifier.local.name);
		}
		// Every use of `type` is rewritten, so drop it from the import
		if (values.some((s: AnyNode) => s.imported?.name === "type")) {
			const kept = values.filter((s: AnyNode) => s.imported?.name !== "type");
			const defaults = kept.filter(
				(s: AnyNode) => s.type === "ImportDefaultSpecifier",
			);
			const named = kept.filter((s: AnyNode) => s.type === "ImportSpecifier");
			const text = (nodes: AnyNode[]) =>
				nodes.map((node) => code.slice(node.start, node.end)).join(", ");
			output.update(
				statement.specifiers[0].type === "ImportDefaultSpecifier"
					? statement.specifiers[0].start
					: code.indexOf("{", statement.start),
				code.lastIndexOf("}", statement.source.start) + 1,
				[text(defaults), `{ ${text(named)} }`].filter(Boolean).join(", "),
			);
		}
	}
	if (!isRedirected) return undefined;

	let schemaCount = 0;
	/** The nodes that a schema was moved ahead of. */
	const anchors = new Set<AnyNode>();

	const rewriteCall = (call: AnyNode, anchor: AnyNode) => {
		const [schema, config] = call.arguments as AnyNode[];
		if (
			!schema ||
			call.arguments.some((a: AnyNode) => a.type === "SpreadElement")
		)
			fail(call, "calls arkenv() without a schema the build can read.");
		const onUndeclaredKey = readUndeclaredKey(config);
		if (onUndeclaredKey === undefined) {
			fail(
				config as AnyNode,
				"passes arkenv() options the build can't read. Write them as an object in the call, with no spread, and `onUndeclaredKey` as a string.",
			);
		}
		const name = `${SCHEMA}${schemaCount++}`;
		output.prependRight(
			(schema as AnyNode).start,
			`const ${name} = ${SCOPE}.type(`,
		);
		output.appendLeft(
			(schema as AnyNode).end,
			`).onUndeclaredKey(${JSON.stringify(onUndeclaredKey)}); `,
		);
		output.appendLeft(
			(schema as AnyNode).start,
			`${name}, ${name}.in.toJsonSchema({ fallback: ${FALLBACK} }), ${ERRORS}`,
		);
		output.move(
			(schema as AnyNode).start,
			(schema as AnyNode).end,
			anchor.start,
		);
		anchors.add(anchor);
	};

	// `anchor` is the nearest node a declaration can be written ahead of: a
	// statement, or a lazy expression, which gets a function body to hold it
	const visit = (node: AnyNode, parent: AnyNode, anchor: AnyNode) => {
		if (node.type === "Identifier") {
			const isArkenv = arkenvNames.has(node.name);
			if (!isArkenv && !typeNames.has(node.name)) return;
			const isCalled =
				parent.type === "CallExpression" && parent.callee === node;
			if (isArkenv && isCalled) return rewriteCall(parent, anchor);
			if (
				!isArkenv &&
				(isCalled ||
					(parent.type === "MemberExpression" && parent.object === node))
			) {
				output.update(node.start, node.end, `${SCOPE}.type`);
				return;
			}
			fail(
				node,
				`uses \`${node.name}\` from @arkenv/core other than by calling it, or declares another \`${node.name}\`. Call it directly, and give anything else another name.`,
			);
		}
		const holdsStatements =
			node.type === "BlockStatement" || node.type === "StaticBlock";
		const lazy = lazyExpressionOf(node);
		for (const child of childrenOf(node)) {
			visit(child, node, holdsStatements || child === lazy ? child : anchor);
		}
		if (lazy && anchors.has(lazy)) {
			const isArrowBody = node.type === "ArrowFunctionExpression";
			output.appendLeft(lazy.start, isArrowBody ? "{ " : "(() => { ");
			output.prependRight(lazy.start, "return ");
			output.appendLeft(lazy.end, isArrowBody ? "; }" : "; })()");
		}
	};
	for (const statement of body) {
		if (statement.type === "ImportDeclaration") continue;
		visit(statement, root, statement);
	}

	// After the imports, as what's ahead of a directive turns it off
	const first = body.find(
		(statement) =>
			statement.type !== "ImportDeclaration" && !statement.directive,
	);
	if (first && (schemaCount || typeNames.size)) {
		output.appendLeft(first.start, PRELUDE);
	}
	const result = output.toString();
	return {
		code: result,
		lineAt(offset) {
			const before = result.slice(0, offset).split("\n");
			const column = before[before.length - 1]?.length ?? 0;
			// What the rewriting adds has no place in the source, so take the next part
			const part = output
				.generateDecodedMap({ hires: true })
				.mappings[before.length - 1]?.find(
					(segment) => segment.length > 1 && segment[0] >= column,
				);
			return part?.[2] === undefined ? undefined : part[2] + 1;
		},
	};
}
