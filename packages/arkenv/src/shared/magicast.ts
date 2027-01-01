import type { ASTNode, ProxifiedModule } from "magicast";

/*
 * Resolve a locally declared const to its initializer. The returned Magicast
 * proxy edits the initializer in place.
 */
export function resolveDefaultExport(mod: ProxifiedModule) {
	const program = mod.$ast as Extract<ASTNode, { type: "Program" }>;
	const exportNode = program.body.find(
		(node) => node.type === "ExportDefaultDeclaration",
	);
	if (exportNode?.declaration.type !== "Identifier") return mod.exports.default;
	const exported = exportNode.declaration;

	// A `let` or `var` can get another value before the export.
	const init = program.body
		.flatMap((node) =>
			node.type === "VariableDeclaration" && node.kind === "const"
				? node.declarations
				: [],
		)
		.find(
			({ id }) => id.type === "Identifier" && id.name === exported.name,
		)?.init;
	if (!init) return mod.exports.default;

	// Magicast only makes editable proxies for exported nodes.
	exportNode.declaration = init;
	try {
		return mod.exports.default;
	} finally {
		exportNode.declaration = exported;
	}
}
