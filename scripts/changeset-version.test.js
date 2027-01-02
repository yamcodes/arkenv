import { execFileSync } from "node:child_process";
import {
	copyFileSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";

const root = fileURLToPath(new URL("..", import.meta.url));
let dir;

afterEach(() => {
	if (dir) rmSync(dir, { recursive: true, force: true });
});

describe("changeset version", () => {
	// The release workflow runs this on `main` only, so a pull request that
	// updates Changesets can't show that it fails with our config.
	it("writes a changelog with this repository's config", () => {
		dir = mkdtempSync(join(tmpdir(), "changeset-version-"));
		const write = (file, content) => writeFileSync(join(dir, file), content);
		const json = (file) => JSON.parse(readFileSync(join(root, file), "utf8"));

		mkdirSync(join(dir, ".changeset"));
		mkdirSync(join(dir, "packages/demo"), { recursive: true });
		symlinkSync(
			join(root, "node_modules"),
			join(dir, "node_modules"),
			"junction",
		);
		copyFileSync(join(root, "biome.jsonc"), join(dir, "biome.jsonc"));
		write("nub.lock", "");
		write("pnpm-workspace.yaml", "packages:\n  - packages/*\n");
		write(
			"package.json",
			JSON.stringify({
				name: "fixture",
				private: true,
				packageManager: json("package.json").packageManager,
			}),
		);
		write(
			"packages/demo/package.json",
			JSON.stringify({ name: "demo", version: "1.0.0" }),
		);
		write(
			".changeset/config.json",
			JSON.stringify({
				...json(".changeset/config.json"),
				// The real changelog needs GitHub, and the lists name real packages.
				changelog: "@changesets/changelog-git",
				fixed: [],
				ignore: [],
			}),
		);
		write(".changeset/fix.md", '---\n"demo": patch\n---\n\nFix it\n');
		execFileSync("git", ["init", "-q"], { cwd: dir });

		execFileSync(
			process.execPath,
			[join(root, "node_modules/@changesets/cli/bin.js"), "version"],
			{ cwd: dir, stdio: "pipe" },
		);

		expect(
			readFileSync(join(dir, "packages/demo/CHANGELOG.md"), "utf8"),
		).toContain("## 1.0.1");
	});
});
