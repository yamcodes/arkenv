import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import dedent from "dedent";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NodeProjectScannerAdapter } from "@/adapters";
import { stripAnsi } from "@/test/utils";
import { NodeWorkspace, Workspace } from ".";

describe("NodeWorkspace", () => {
	let tempDir: string;
	let workspace: NodeWorkspace;

	beforeEach(async () => {
		tempDir = await fsp.mkdtemp(
			path.join(os.tmpdir(), "arkenv-workspace-test-"),
		);
		workspace = new NodeWorkspace(true, "ignore");
		vi.spyOn(process, "cwd").mockReturnValue(tempDir);
	});

	afterEach(async () => {
		await fsp.rm(tempDir, { recursive: true, force: true });
	});

	it("detects existence of files", async () => {
		await fsp.writeFile(path.join(tempDir, "exists.txt"), "hello");
		expect(await workspace.exists(path.join(tempDir, "exists.txt"))).toBe(true);
		expect(await workspace.exists(path.join(tempDir, "missing.txt"))).toBe(
			false,
		);
	});

	it("reads and writes files", async () => {
		const filePath = path.join(tempDir, "test.txt");
		await workspace.writeFile(filePath, "content");
		expect(await workspace.readFile(filePath)).toBe("content");
	});

	it("creates directories recursively when writing files", async () => {
		const dirPath = path.join(tempDir, "deep/dir");
		const filePath = path.join(dirPath, "test.txt");
		await workspace.mkdir(dirPath, true);
		await workspace.writeFile(filePath, "content");
		expect(await workspace.readFile(filePath)).toBe("content");
	});

	it("detects framework from package.json", async () => {
		const pkgPath = path.join(tempDir, "package.json");
		await workspace.writeFile(
			pkgPath,
			JSON.stringify({ dependencies: { vite: "*" } }),
		);
		await fsp.writeFile(path.join(tempDir, "index.html"), "");
		const helper = new NodeProjectScannerAdapter();
		const framework = await helper.detectFramework(tempDir);
		expect(framework).toBe("vite");
	});

	it("detects nextjs framework in workspace", async () => {
		const pkgPath = path.join(tempDir, "package.json");
		await workspace.writeFile(
			pkgPath,
			JSON.stringify({ dependencies: { next: "*" } }),
		);
		const ws = new Workspace({ cwd: tempDir });
		const framework = await ws.detectFramework();
		expect(framework).toBe("nextjs");
	});

	it("asserts detection priority when both package.json and config files exist", async () => {
		const pkgPath = path.join(tempDir, "package.json");
		await fsp.writeFile(
			pkgPath,
			JSON.stringify({ dependencies: { vite: "*" } }),
		);
		await fsp.writeFile(path.join(tempDir, "index.html"), "");
		await fsp.writeFile(path.join(tempDir, "bun.config.js"), "");

		const scanner = new NodeProjectScannerAdapter();
		const framework = await scanner.detectFramework(tempDir);
		expect(framework).toBe("vite");
	});

	it("handles error when reading a non-existent file", async () => {
		await expect(workspace.readFile("non-existent.txt")).rejects.toThrow();
	});

	it.skipIf(process.platform === "win32")(
		"handles error when writing to a read-only directory",
		async () => {
			const roDir = path.join(tempDir, "readonly");
			await fsp.mkdir(roDir);
			await fsp.chmod(roDir, 0o444);
			const filePath = path.join(roDir, "test.txt");
			await expect(workspace.writeFile(filePath, "content")).rejects.toThrow();
			await fsp.chmod(roDir, 0o755); // Cleanup for afterEach
		},
	);

	it("ensures vite plugin injection", async () => {
		const viteConfig = dedent`
			import { defineConfig } from "vite"
			export default defineConfig({
				plugins: []
			})
		`;
		const configPath = path.join(tempDir, "vite.config.ts");
		await fsp.writeFile(configPath, viteConfig);

		const result = await workspace.bootstrapViteConfig(configPath, "./env");
		expect(result.success).toBe(true);
		expect(result.updated).toBe(true);

		const updated = await fsp.readFile(configPath, "utf-8");
		expect(updated).toContain('import arkenvPlugin from "@arkenv/vite-plugin"');
		expect(updated).toContain("arkenvPlugin()");
	});

	it("is idempotent when ensuring vite plugin", async () => {
		const viteConfig = dedent`
			import arkenvVitePlugin from "@arkenv/vite-plugin"
			export default {
				plugins: [arkenvVitePlugin()]
			}
		`;
		const configPath = path.join(tempDir, "vite.config.ts");
		await fsp.writeFile(configPath, viteConfig);

		const result = await workspace.bootstrapViteConfig(configPath, "./env");
		expect(result.success).toBe(true);
		expect(result.updated).toBe(false);
	});

	it("returns instructions for bun features", async () => {
		const result = await workspace.bootstrapBunConfig(null, ["serve", "build"]);
		expect(result.success).toBe(true);
		if (result.success) {
			const stripped = stripAnsi(result.instructions);
			expect(stripped).toContain("Bun Fullstack (Bun.serve) Integration");
			expect(stripped).toContain(
				"Bun Fullstack programmatic bundling (Bun.build)",
			);
			expect(stripped).toContain("inline environment variables");
			expect(stripped).toContain('plugins = ["@arkenv/bun-plugin"]');
		}
	});

	it("points bun instructions at the standard plugin for Zod", async () => {
		const result = await workspace.bootstrapBunConfig(null, ["serve"], {
			standard: true,
		});
		expect(result.success).toBe(true);
		if (result.success) {
			expect(stripAnsi(result.instructions)).toContain(
				'plugins = ["@arkenv/bun-plugin/standard"]',
			);
		}
	});

	it("returns instructions for vanilla bun integration", async () => {
		const result = await workspace.bootstrapBunConfig(null, []);
		expect(result.success).toBe(true);
		if (result.success) {
			expect(stripAnsi(result.instructions)).toContain(
				"Vanilla Bun runtime integration",
			);
		}
	});

	it("handles execute failures with output", async () => {
		const scriptPath = path.join(tempDir, "fail.cjs");
		await fsp.writeFile(
			scriptPath,
			"console.error('hello error');\nprocess.exit(1);\n",
		);

		const pipeWorkspace = new NodeWorkspace(true, "pipe");
		await expect(
			pipeWorkspace.execute(process.execPath, [scriptPath]),
		).rejects.toThrow(/Command failed with code 1/);
	});

	it("starts package managers, which are .cmd files on Windows", async () => {
		const files = {
			npm: '#!/bin/sh\necho "$@" > args.txt\n',
			"npm.cmd": "@echo %*> args.txt\r\n",
		};
		for (const [name, content] of Object.entries(files)) {
			await fsp.writeFile(path.join(tempDir, name), content, { mode: 0o755 });
		}
		vi.stubEnv("PATH", `${tempDir}${path.delimiter}${process.env.PATH}`);

		try {
			const args = ["install", "@arkenv/core@1", "arktype@2"];
			await workspace.execute("npm", args, tempDir);
			const received = await fsp.readFile(
				path.join(tempDir, "args.txt"),
				"utf-8",
			);
			expect(received.trim()).toBe(args.join(" "));
		} finally {
			vi.unstubAllEnvs();
		}
	});

	it("finds vite config files", async () => {
		await fsp.writeFile(path.join(tempDir, "vite.config.mts"), "");
		const found = await workspace.findViteConfig();
		expect(found).toContain("vite.config.mts");
	});

	it("finds bun config files", async () => {
		await fsp.writeFile(path.join(tempDir, "bunfig.toml"), "");
		const found = await workspace.findBunConfig();
		expect(found).toContain("bunfig.toml");
	});

	it("finds nextjs config files", async () => {
		await fsp.writeFile(path.join(tempDir, "next.config.ts"), "");
		const found = await workspace.findNextjsConfig();
		expect(found).toContain("next.config.ts");
	});

	it("finds nextjs config with .mts extension", async () => {
		await fsp.writeFile(path.join(tempDir, "next.config.mts"), "");
		const found = await workspace.findNextjsConfig();
		expect(found).toContain("next.config.mts");
	});

	it("returns null if no nextjs config found", async () => {
		const found = await workspace.findNextjsConfig();
		expect(found).toBeNull();
	});

	it("bootstraps nextjs config by injecting withArkEnv wrapper", async () => {
		const nextConfig = dedent`
			export default {
				experimental: {}
			}
		`;
		const configPath = path.join(tempDir, "next.config.ts");
		await fsp.writeFile(configPath, nextConfig);

		const result = await workspace.bootstrapNextjsConfig(configPath);
		expect(result.success).toBe(true);
		expect(result.updated).toBe(true);

		const updated = await fsp.readFile(configPath, "utf-8");
		expect(updated).toContain('from "@arkenv/nextjs/config"');
		expect(updated).toContain("withArkEnv({");
	});

	it("is idempotent when bootstrapping nextjs config that already uses withArkEnv", async () => {
		const nextConfig = dedent`
			import { withArkEnv } from "@arkenv/nextjs/config"
			export default withArkEnv({
				experimental: {}
			})
		`;
		const configPath = path.join(tempDir, "next.config.ts");
		await fsp.writeFile(configPath, nextConfig);

		const result = await workspace.bootstrapNextjsConfig(configPath);
		expect(result.success).toBe(true);
		expect(result.updated).toBe(false);
	});

	it("finds rsbuild config files", async () => {
		await fsp.writeFile(path.join(tempDir, "rsbuild.config.ts"), "");
		const found = await workspace.findRsbuildConfig();
		expect(found).toContain("rsbuild.config.ts");
	});

	it("bootstraps rsbuild config by injecting arkenvPlugin", async () => {
		const rsbuildConfig = dedent`
			import { defineConfig } from "@rsbuild/core";
			export default defineConfig({
				plugins: []
			});
		`;
		const configPath = path.join(tempDir, "rsbuild.config.ts");
		await fsp.writeFile(configPath, rsbuildConfig);

		const result = await workspace.bootstrapRsbuildConfig(configPath);
		expect(result.success).toBe(true);
		expect(result.updated).toBe(true);

		const updated = await fsp.readFile(configPath, "utf-8");
		expect(updated).toContain('from "@arkenv/rsbuild-plugin"');
		expect(updated).toContain("arkenvPlugin()");
	});

	it("is idempotent when bootstrapping rsbuild config that already has the plugin", async () => {
		const rsbuildConfig = dedent`
			import { arkenvRsbuildPlugin } from "@arkenv/rsbuild-plugin";
			export default {
				plugins: [arkenvRsbuildPlugin()]
			};
		`;
		const configPath = path.join(tempDir, "rsbuild.config.ts");
		await fsp.writeFile(configPath, rsbuildConfig);

		const result = await workspace.bootstrapRsbuildConfig(configPath);
		expect(result.success).toBe(true);
		expect(result.updated).toBe(false);
	});
});
