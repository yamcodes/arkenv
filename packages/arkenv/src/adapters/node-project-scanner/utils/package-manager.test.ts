import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PackageManager } from "@/shared/package-manager";
import { detectPackageManager } from "./package-manager";

const NPM_AGENT = "npm/10.9.9 node/v22.0.0 linux x64";
const BERRY_LOCKFILE = "__metadata:\n  version: 8\n";
const CLASSIC_LOCKFILE = "# yarn lockfile v1\n";

describe("detectPackageManager", () => {
	let root: string;
	/** The package managers on the machine. */
	let installed: Partial<Record<PackageManager, string>>;

	const detect = (dir = ".") =>
		detectPackageManager(
			path.join(root, dir),
			async (name) => installed[name] ?? null,
		);

	/** Write files inside the project, creating their directories. */
	async function write(files: Record<string, string>) {
		for (const [file, content] of Object.entries(files)) {
			const filePath = path.join(root, file);
			await fsp.mkdir(path.dirname(filePath), { recursive: true });
			await fsp.writeFile(filePath, content);
		}
	}

	beforeEach(async () => {
		root = await fsp.mkdtemp(path.join(os.tmpdir(), "package-manager-"));
		installed = {
			pnpm: "10.28.0",
			yarn: "1.22.22",
			bun: "1.3.0",
			nub: "0.11.8",
		};
		vi.stubEnv("npm_config_user_agent", NPM_AGENT);
		await write({ "package.json": "{}" });
	});

	afterEach(async () => {
		vi.unstubAllEnvs();
		await fsp.rm(root, { recursive: true, force: true });
	});

	it("runs the package manager to see whether it is installed", async () => {
		await write({ "yarn.lock": CLASSIC_LOCKFILE });
		const bin = path.join(root, "bin");
		vi.stubEnv("PATH", `${bin}${path.delimiter}${process.env.PATH}`);

		// Windows runs `yarn.cmd`, as npm installs it there.
		await write({
			"bin/yarn": "#!/bin/sh\necho 1.22.22\n",
			"bin/yarn.cmd": "@echo 1.22.22\r\n",
		});
		await fsp.chmod(path.join(bin, "yarn"), 0o755);
		expect(await detectPackageManager(root)).toEqual({
			packageManager: "yarn",
		});

		await write({
			"bin/yarn": "#!/bin/sh\nexit 1\n",
			"bin/yarn.cmd": "@exit 1\r\n",
		});
		expect(await detectPackageManager(root)).toMatchObject({
			packageManager: "npm",
			skipped: { packageManager: "yarn", reason: "yarn is not available" },
		});
	});

	it.each([
		["pnpm/10.0.0 npm/? node/v22.0.0 linux x64", "pnpm"],
		["yarn/4.0.0 npm/? node/v22.0.0 linux x64", "yarn"],
		["bun/1.3.0 npm/? node/v22.0.0 linux x64", "bun"],
		["nub/0.9.3 npm/? node/v22.0.0 linux x64", "nub"],
		[NPM_AGENT, "npm"],
	])(
		"uses the package manager that started the CLI: %s",
		async (agent, expected) => {
			vi.stubEnv("npm_config_user_agent", agent);
			expect(await detect()).toEqual({ packageManager: expected });
		},
	);

	describe.each([
		["npx", NPM_AGENT],
		["no package manager", ""],
	])("when the CLI starts through %s", (_, agent) => {
		beforeEach(() => {
			vi.stubEnv("npm_config_user_agent", agent);
		});

		it.each([
			["pnpm@10.0.0", "pnpm"],
			["yarn@1.22.22", "yarn"],
			["bun@1.3.0", "bun"],
			["nub@0.9.3", "nub"],
			["npm@11.0.0", "npm"],
		])("follows packageManager %s", async (packageManager, expected) => {
			await write({ "package.json": JSON.stringify({ packageManager }) });
			expect(await detect()).toEqual({ packageManager: expected });
		});

		it.each([
			["pnpm-lock.yaml", "pnpm"],
			["yarn.lock", "yarn"],
			["bun.lock", "bun"],
			["bun.lockb", "bun"],
			["nub.lock", "nub"],
			["package-lock.json", "npm"],
			["npm-shrinkwrap.json", "npm"],
		])("follows %s", async (lockfile, expected) => {
			await write({ [lockfile]: "" });
			expect(await detect()).toEqual({ packageManager: expected });
		});

		it.each([
			["packageManager: pnpm@10.28.0", "pnpm"],
			['  "packageManager": "pnpm@12.31.0",', "pnpm"],
			['  "packageManager": "nub@0.11.8",', "nub"],
		])(
			"follows node_modules/.modules.yaml with %s",
			async (content, expected) => {
				await write({
					"package-lock.json": "",
					"node_modules/.modules.yaml": content,
				});
				expect(await detect()).toEqual({ packageManager: expected });
			},
		);
	});

	describe("npm projects", () => {
		it.each(["pnpm-lock.yaml", "yarn.lock", "bun.lock", "nub.lock"])(
			"keep npm with a leftover %s next to package-lock.json",
			async (lockfile) => {
				await write({ "package-lock.json": "", [lockfile]: "" });
				expect(await detect()).toEqual({ packageManager: "npm" });
			},
		);

		it("keep npm when npm made node_modules, whatever else the project names", async () => {
			await write({
				"package.json": JSON.stringify({ packageManager: "pnpm@10.0.0" }),
				"yarn.lock": "",
				"node_modules/.package-lock.json": "",
			});
			expect(await detect()).toEqual({ packageManager: "npm" });
		});

		it.each([
			["is not a workspace", {}],
			["has a workspace without this project", { workspaces: ["packages/*"] }],
			["excludes this project", { workspaces: ["*", "!app"] }],
		])("keep npm when a parent directory %s", async (_, parent) => {
			await write({
				"package.json": JSON.stringify({
					packageManager: "pnpm@10.0.0",
					...parent,
				}),
				"pnpm-lock.yaml": "",
				"node_modules/.modules.yaml": "packageManager: pnpm@10.28.0",
				"app/package.json": "{}",
			});
			expect(await detect("app")).toEqual({ packageManager: "npm" });
		});

		it("keep npm with their own lockfile inside another workspace", async () => {
			await write({
				"pnpm-workspace.yaml": "packages: ['*']",
				"pnpm-lock.yaml": "",
				"app/package-lock.json": "",
			});
			expect(await detect("app")).toEqual({ packageManager: "npm" });
		});
	});

	it.each([
		["bun.lock", { "bun.lock": "" }, "bun"],
		[
			"packageManager",
			{ "package.json": '{"packageManager":"bun@1.3.0"}' },
			"bun",
		],
		[
			"bun.lock next to package-lock.json",
			{ "bun.lock": "", "package-lock.json": "" },
			"npm",
		],
	])(
		"handles npm's marker, which Bun leaves in node_modules, with %s",
		async (_, files, expected) => {
			await write({ "node_modules/.package-lock.json": "", ...files });
			expect(await detect()).toEqual({ packageManager: expected });
		},
	);

	it.each([
		["pnpm made node_modules last", 1, 2, "pnpm"],
		["npm made node_modules last", 2, 1, "npm"],
	])(
		"follows the last install when %s",
		async (_, npmTime, pnpmTime, expected) => {
			await write({
				"node_modules/.package-lock.json": "",
				"node_modules/.modules.yaml": "packageManager: pnpm@10.28.0",
			});
			const nodeModules = path.join(root, "node_modules");
			await fsp.utimes(
				path.join(nodeModules, ".package-lock.json"),
				npmTime,
				npmTime,
			);
			await fsp.utimes(
				path.join(nodeModules, ".modules.yaml"),
				pnpmTime,
				pnpmTime,
			);
			expect(await detect()).toEqual({ packageManager: expected });
		},
	);

	it.each([
		["packages/app", "pnpm-workspace.yaml", "packages: ['packages/*']"],
		["packages/web/app", "pnpm-workspace.yaml", "packages: ['./packages/**']"],
		["app", "package.json", '{"workspaces":["app"]}'],
		[
			"apps/my-app",
			"package.json",
			'{"workspaces":{"packages":["apps/my-*"]}}',
		],
	])("follows the workspace root of %s", async (app, file, content) => {
		await write({
			[file]: content,
			"pnpm-lock.yaml": "",
			[`${app}/package.json`]: "{}",
		});
		expect(await detect(app)).toEqual({ packageManager: "pnpm" });
	});

	describe("when the project's package manager can't install", () => {
		it("falls back to npm when it is missing", async () => {
			installed = {};
			await write({ "pnpm-lock.yaml": "" });
			expect(await detect()).toEqual({
				packageManager: "npm",
				skipped: {
					packageManager: "pnpm",
					reason: "pnpm is not available",
					npmCanInstall: true,
				},
			});
		});

		it("says so when npm can't install either", async () => {
			installed = {};
			await write({
				"node_modules/.modules.yaml": "packageManager: pnpm@10.28.0",
			});
			expect((await detect()).skipped?.npmCanInstall).toBe(false);
		});

		it.each([
			["1.22.22", { "yarn.lock": BERRY_LOCKFILE }, "Yarn 2 or later"],
			[
				"1.22.22",
				{ "package.json": '{"packageManager":"yarn@4.5.0"}' },
				"Yarn 2 or later",
			],
			["4.5.0", { "yarn.lock": CLASSIC_LOCKFILE }, "needs Yarn 1"],
			[
				"1.22.22",
				{
					"package.json": '{"workspaces":["packages/*"]}',
					"yarn.lock": CLASSIC_LOCKFILE,
				},
				"workspace root",
			],
		])("doesn't use Yarn %s with %o", async (version, files, reason) => {
			installed = { yarn: version };
			await write(files);
			const detection = await detect();
			expect(detection.packageManager).toBe("npm");
			expect(detection.skipped?.reason).toContain(reason);
		});

		it.each([
			["1.22.22", CLASSIC_LOCKFILE],
			["4.5.0", BERRY_LOCKFILE],
		])("uses Yarn %s with a matching lockfile", async (version, lockfile) => {
			installed = { yarn: version };
			await write({ "yarn.lock": lockfile });
			expect(await detect()).toEqual({ packageManager: "yarn" });
		});
	});
});
