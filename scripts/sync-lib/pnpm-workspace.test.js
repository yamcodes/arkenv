import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { pnpmWorkspaceContent, syncPnpmWorkspaces } from "./pnpm-workspace.js";

describe("pnpmWorkspaceContent", () => {
	it("approves the packages in allowScripts", () => {
		expect(
			pnpmWorkspaceContent({
				allowScripts: { "@nubjs/nub": true, bun: true, sharp: false },
			}),
		).toBe('allowBuilds:\n  "@nubjs/nub": true\n  "bun": true\n');
	});

	it("isn't needed for packages that init approves itself", () => {
		expect(
			pnpmWorkspaceContent({ allowScripts: { esbuild: true } }),
		).toBeNull();
		expect(pnpmWorkspaceContent({})).toBeNull();
	});
});

describe("syncPnpmWorkspaces", () => {
	let dir;

	beforeEach(() => {
		dir = mkdtempSync(join(tmpdir(), "examples-"));
		for (const [name, allowScripts] of [
			["needs-it", { bun: true }],
			["stale", {}],
		]) {
			mkdirSync(join(dir, name));
			writeFileSync(
				join(dir, name, "package.json"),
				JSON.stringify({ allowScripts }),
			);
		}
		writeFileSync(join(dir, "stale", "pnpm-workspace.yaml"), "allowBuilds:\n");
	});

	afterEach(() => rmSync(dir, { recursive: true, force: true }));

	it("only reports drift in check mode", () => {
		expect(syncPnpmWorkspaces(true, dir).sort()).toEqual(["needs-it", "stale"]);
		expect(existsSync(join(dir, "needs-it", "pnpm-workspace.yaml"))).toBe(
			false,
		);
	});

	it("writes missing files and removes stale ones", () => {
		syncPnpmWorkspaces(false, dir);
		expect(
			readFileSync(join(dir, "needs-it", "pnpm-workspace.yaml"), "utf-8"),
		).toBe('allowBuilds:\n  "bun": true\n');
		expect(existsSync(join(dir, "stale", "pnpm-workspace.yaml"))).toBe(false);
		expect(syncPnpmWorkspaces(true, dir)).toEqual([]);
	});
});
