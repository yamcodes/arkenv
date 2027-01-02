import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const readJson = (file: string) =>
	JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), "utf8"));

const SCHEMAS = "https://agent-plugins.org/schemas/1.0.0";

describe("Agent Plugins manifests", () => {
	const manifest = readJson("plugin.json");
	const mcp = readJson("mcp.json");

	it("declare the same specification version", () => {
		expect(manifest.$schema).toBe(`${SCHEMAS}/plugin.schema.json`);
		expect(mcp.$schema).toBe(`${SCHEMAS}/mcp.schema.json`);
	});

	it("carry the same metadata as .plugin/plugin.json", () => {
		const { $schema, ...metadata } = manifest;
		expect(metadata).toEqual(readJson(".plugin/plugin.json"));
	});

	it("start the same MCP servers as .mcp.json", () => {
		// `npx` run in the plugin root resolves the package to itself and fails.
		const agentPluginsFields = { type: "stdio", cwd: "$" + "{PLUGIN_DATA}" };
		const expected = Object.fromEntries(
			Object.entries<object>(readJson(".mcp.json").mcpServers).map(
				([name, server]) => [name, { ...server, ...agentPluginsFields }],
			),
		);
		expect(mcp.mcpServers).toEqual(expected);
	});

	it("are published", () => {
		expect(readJson("package.json").files).toEqual(
			expect.arrayContaining(["plugin.json", "mcp.json"]),
		);
	});
});
