import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
	PLUGIN_MANIFESTS,
	PLUGIN_PACKAGE,
	setManifestVersion,
} from "./sync-plugin-version.js";

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");

describe("setManifestVersion", () => {
	it("changes only the version", () => {
		const manifest = `{
	"name": "arkenv",
	"version": "0.0.0",
	"keywords": ["arkenv", "mcp"]
}
`;
		expect(setManifestVersion(manifest, "1.0.0")).toBe(
			manifest.replace("0.0.0", "1.0.0"),
		);
	});

	it("throws when the manifest does not have exactly one version", () => {
		expect(() => setManifestVersion("{}", "1.0.0")).toThrow("found 0");
		expect(() =>
			setManifestVersion('{"version": "1", "x": {"version": "2"}}', "3"),
		).toThrow("found 2");
	});
});

describe("plugin manifests", () => {
	const { version } = JSON.parse(
		readFileSync(resolve(rootDir, PLUGIN_PACKAGE), "utf8"),
	);

	it.each(PLUGIN_MANIFESTS)("%s matches the package version", (path) => {
		const manifest = readFileSync(resolve(rootDir, path), "utf8");
		expect(setManifestVersion(manifest, version)).toBe(manifest);
	});
});
