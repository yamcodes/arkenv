import { mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resolveProjectRoot } from "./project-root";
import { createMcpServer } from "./server";

let dir: string;

beforeEach(() => {
	vi.stubEnv("PLUGIN_ROOT", undefined);
	vi.stubEnv("PLUGIN_DATA", undefined);
	dir = mkdtempSync(path.join(tmpdir(), "arkenv-project-root-"));
});

afterEach(() => {
	rmSync(dir, { recursive: true, force: true });
});

describe("resolveProjectRoot", () => {
	it("defaults to the working directory", () => {
		expect(resolveProjectRoot()).toBe(process.cwd());
	});

	it("keeps the default when the host sets PLUGIN_ROOT but starts in the project", () => {
		vi.stubEnv("PLUGIN_ROOT", dir);
		expect(resolveProjectRoot()).toBe(process.cwd());
	});

	it.each([
		"PLUGIN_ROOT",
		"PLUGIN_DATA",
	])("requires an absolute path when the server runs in %s", (name) => {
		vi.stubEnv(name, process.cwd());
		expect(() => resolveProjectRoot()).toThrow("`cwd`");
		expect(() => resolveProjectRoot("my-app")).toThrow("`cwd`");
		expect(() => resolveProjectRoot(process.cwd())).toThrow("`cwd`");
		expect(resolveProjectRoot(dir)).toBe(dir);
	});

	it("compares real paths", () => {
		const link = path.join(dir, "link");
		symlinkSync(process.cwd(), link, "junction");
		vi.stubEnv("PLUGIN_DATA", link);
		expect(() => resolveProjectRoot()).toThrow("`cwd`");
	});
});

describe("MCP tools on an Agent Plugins host", () => {
	it.each(["audit", "init"])("%s asks for cwd", async (name) => {
		vi.stubEnv("PLUGIN_DATA", process.cwd());
		const client = new Client({ name: "test", version: "1.0.0" });
		const [clientTransport, serverTransport] =
			InMemoryTransport.createLinkedPair();
		await createMcpServer().connect(serverTransport);
		await client.connect(clientTransport);
		try {
			const result = await client.callTool({ name, arguments: {} });
			expect(result.isError).toBe(true);
			expect(JSON.stringify(result.content)).toContain("`cwd`");
		} finally {
			await client.close();
		}
	});
});
