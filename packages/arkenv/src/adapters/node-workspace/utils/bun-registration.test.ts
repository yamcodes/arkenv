import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { findMissingBunPlugins, hasServePlugin } from "./bun-registration";

describe("hasServePlugin", () => {
	it.each([
		["the plugin", `[serve.static]\nplugins = ["@arkenv/bun-plugin"]`],
		[
			"the standard entry",
			`[serve.static]\nplugins = ['@arkenv/bun-plugin/standard']`,
		],
		[
			"a list over several lines with comments",
			`[serve]\nport = 3000\r\n\r\n[serve.static] # client\r\nenv = "BUN_PUBLIC_*"\r\nplugins = [\r\n  "bun-plugin-tailwind", # ["css"]\r\n  "@arkenv/bun-plugin",\r\n]\r\n`,
		],
		[
			"a # inside another string",
			`[serve.static]\nplugins = ["./#a.ts", "@arkenv/bun-plugin"]`,
		],
	])("accepts %s", (_, bunfig) => {
		expect(hasServePlugin(bunfig)).toBe(true);
	});

	it.each([
		["an empty file", ""],
		["other plugins", `[serve.static]\nplugins = ["bun-plugin-tailwind"]`],
		[
			"a commented-out list",
			`[serve.static]\n# plugins = ["@arkenv/bun-plugin"]`,
		],
		[
			"a commented-out entry",
			`[serve.static]\nplugins = [\n  # "@arkenv/bun-plugin",\n]`,
		],
		[
			"another table",
			`[serve.static]\nenv = "BUN_PUBLIC_*"\n\n[test]\nplugins = ["@arkenv/bun-plugin"]`,
		],
		["another key", `[serve.static]\npreload = ["@arkenv/bun-plugin"]`],
	])("rejects %s", (_, bunfig) => {
		expect(hasServePlugin(bunfig)).toBe(false);
	});
});

describe("findMissingBunPlugins", () => {
	const build = `await Bun.build({ entrypoints: ["./index.html"] });\n`;
	const withPlugin = `import arkenvPlugin from "@arkenv/bun-plugin";\nawait Bun.build({ plugins: [arkenvPlugin] });\n`;
	let cwd: string;

	beforeEach(async () => {
		cwd = await fsp.mkdtemp(path.join(os.tmpdir(), "arkenv-bun-"));
	});

	afterEach(async () => {
		await fsp.rm(cwd, { recursive: true, force: true });
	});

	const write = (name: string, content: string) =>
		fsp.writeFile(path.join(cwd, name), content);

	it("finds nothing for a project without Bun features", async () => {
		expect(await findMissingBunPlugins(cwd)).toEqual([]);
	});

	it("checks serve and build separately", async () => {
		await write(
			"bunfig.toml",
			`[serve.static]\nplugins = ["@arkenv/bun-plugin"]`,
		);
		await write("build.ts", build);

		expect(await findMissingBunPlugins(cwd, ["serve", "build"])).toEqual([
			{ feature: "build", path: path.join(cwd, "build.ts") },
		]);

		await write("bunfig.toml", "");
		await write("build.ts", withPlugin);

		expect(await findMissingBunPlugins(cwd, ["serve", "build"])).toEqual([
			{ feature: "serve", path: path.join(cwd, "bunfig.toml") },
		]);
	});

	it.each([
		["a line comment", `// import p from "@arkenv/bun-plugin";`],
		["a block comment", `/*\nimport p from "@arkenv/bun-plugin";\n*/`],
		["a trailing comment", `const a = 1; // from "@arkenv/bun-plugin"`],
		["a string", `console.log("add @arkenv/bun-plugin");`],
	])("doesn't count the plugin in %s as registered", async (_, line) => {
		await write("build.ts", `${line}\n${build}`);

		expect(await findMissingBunPlugins(cwd, ["build"])).toHaveLength(1);
	});

	it.each([
		`import "./a"; import p from "@arkenv/bun-plugin/standard";`,
		`const glob = "src/**/*.ts"; const p = await import("@arkenv/bun-plugin"); /* x */`,
		`const url = /https?:\\/\\//; const p = await import("@arkenv/bun-plugin");`,
		`const { arkenvPlugin } = require('@arkenv/bun-plugin');`,
	])("accepts %s", async (line) => {
		await write("build.ts", `${line}\n${build}`);

		expect(await findMissingBunPlugins(cwd, ["build"])).toEqual([]);
	});

	it("names no file when it can't tell which build needs the plugin", async () => {
		await write("build-client.ts", build);
		await write("build-server.ts", build);

		expect(await findMissingBunPlugins(cwd, ["build"])).toEqual([
			{ feature: "build" },
		]);

		await write("build-client.ts", withPlugin);

		expect(await findMissingBunPlugins(cwd, ["build"])).toEqual([]);
	});
});
