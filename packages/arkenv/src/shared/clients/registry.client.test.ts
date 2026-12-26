import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type ExampleRegistry, RegistryClient } from "./registry.client";

const EXPECTED_REGISTRY_URL =
	"https://raw.githubusercontent.com/yamcodes/arkenv/HEAD/examples/registry.json";

describe("RegistryClient", () => {
	let client: RegistryClient;
	const originalFetch = globalThis.fetch;

	beforeEach(() => {
		client = new RegistryClient();
	});

	afterEach(() => {
		globalThis.fetch = originalFetch;
		vi.restoreAllMocks();
	});

	it("fetches the example registry from the HEAD ref URL", async () => {
		const remoteRegistry: ExampleRegistry = {
			examples: [
				{
					id: "basic",
					name: "Basic",
					description: "A minimal ArkEnv setup in Node.js",
					framework: "vanilla",
				},
			],
		};

		globalThis.fetch = vi.fn().mockResolvedValue({
			ok: true,
			json: async () => remoteRegistry,
		} as Response);

		const result = await client.fetchRegistry();

		expect(globalThis.fetch).toHaveBeenCalledWith(EXPECTED_REGISTRY_URL);
		expect(result).toEqual(remoteRegistry);
	});

	it("falls back to bundled defaults when the HTTP response is not ok", async () => {
		globalThis.fetch = vi.fn().mockResolvedValue({
			ok: false,
			statusText: "Not Found",
		} as Response);

		const result = await client.fetchRegistry();

		expect(globalThis.fetch).toHaveBeenCalledWith(EXPECTED_REGISTRY_URL);
		expect(result.examples.length).toBeGreaterThan(0);
		expect(result.examples.some((example) => example.id === "basic")).toBe(
			true,
		);
	});

	it("falls back to bundled defaults on network failure", async () => {
		globalThis.fetch = vi.fn().mockRejectedValue(new Error("ENOTFOUND"));

		const result = await client.fetchRegistry();

		expect(globalThis.fetch).toHaveBeenCalledWith(EXPECTED_REGISTRY_URL);
		expect(result.examples.length).toBeGreaterThan(0);
		expect(
			result.examples.some((example) => example.id === "with-nextjs"),
		).toBe(true);
	});
});
