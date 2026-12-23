import { execFileSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Resolve dpdm's JS entry from the repo root install.
 *
 * @param packageRoot The CLI package root directory
 * @returns Absolute path to dpdm's CLI script
 */
function resolveDpdmJs(packageRoot: string): string {
	// Resolve the JS entry — not node_modules/.bin/dpdm — so Windows does
	// not need the pnpm `.cmd` shim that execFileSync cannot launch.
	// dpdm is a root-workspace dep; avoid createRequire from this package
	// (WARN_PHANTOM_DEP) by walking to the repo root node_modules.
	return join(packageRoot, "../../node_modules/dpdm/lib/bin/dpdm.js");
}

/**
 * Run dpdm against an entry file and fail the process on circular imports.
 *
 * @param entry Entry file relative to cwd
 * @param cwd Working directory for the dpdm process
 * @throws When dpdm exits non-zero, including when a cycle is found
 */
function runDpdm(entry: string, cwd: string): void {
	const packageRoot = join(__dirname, "..");
	execFileSync(
		process.execPath,
		[
			resolveDpdmJs(packageRoot),
			entry,
			"--no-warning",
			"--no-tree",
			"--exit-code",
			"circular:1",
		],
		{
			cwd,
			stdio: "pipe",
		},
	);
}

describe("Circular Imports", () => {
	it("should not have any circular imports", () => {
		const packageRoot = join(__dirname, "..");
		try {
			// Call dpdm via node — `pnpm dpdm` goes through the nub pnpm shim and
			// can hang past vitest's default timeout under CI.
			runDpdm("src/index.ts", packageRoot);
		} catch (error: any) {
			const output = error.stdout?.toString() || error.message;
			throw new Error(`Circular imports detected:\n${output}`);
		}
	}, 15_000);

	it("fails when the graph contains a cycle", async () => {
		const dir = await mkdtemp(join(tmpdir(), "arkenv-circular-"));
		try {
			await writeFile(
				join(dir, "a.ts"),
				'import { b } from "./b.ts";\nexport const a = b;\n',
			);
			await writeFile(
				join(dir, "b.ts"),
				'import { a } from "./a.ts";\nexport const b = a;\n',
			);

			expect(() => runDpdm("a.ts", dir)).toThrow();
		} finally {
			await rm(dir, { recursive: true, force: true });
		}
	}, 15_000);
});
