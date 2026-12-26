import { describe, expect, it, vi } from "vitest";
import {
	inspectPublishedPackage,
	parseArgs,
	parsePublishedPackages,
	waitForPublishedPackages,
} from "./wait-for-published-packages.js";

describe("parsePublishedPackages", () => {
	it("parses changesets/action published-packages JSON", () => {
		expect(
			parsePublishedPackages(
				'[{"name":"arkenv","version":"1.0.0-rc.2"},{"name":"@arkenv/core","version":"1.0.0-rc.2"}]',
			),
		).toEqual([
			{ name: "arkenv", version: "1.0.0-rc.2" },
			{ name: "@arkenv/core", version: "1.0.0-rc.2" },
		]);
	});

	it("treats empty input as no packages", () => {
		expect(parsePublishedPackages("")).toEqual([]);
		expect(parsePublishedPackages("[]")).toEqual([]);
	});

	it("rejects invalid entries", () => {
		expect(() => parsePublishedPackages('[{"name":"arkenv"}]')).toThrow(
			/invalid published package entry/,
		);
		expect(() => parsePublishedPackages("{}")).toThrow(/JSON array/);
	});
});

describe("inspectPublishedPackage", () => {
	it("matches a prerelease against the channel dist-tag", () => {
		const execNpm = vi.fn(() => "1.0.0-rc.5");
		expect(
			inspectPublishedPackage(
				{ name: "@arkenv/core", version: "1.0.0-rc.5" },
				execNpm,
			),
		).toEqual({
			ready: true,
			actual: "1.0.0-rc.5",
			expected: "1.0.0-rc.5",
			tag: "rc",
		});
		expect(execNpm).toHaveBeenCalledWith([
			"view",
			"@arkenv/core",
			"version",
			"--tag=rc",
		]);
	});

	it("treats a stale prerelease dist-tag as not ready", () => {
		const execNpm = vi.fn(() => "1.0.0-rc.4");
		expect(
			inspectPublishedPackage(
				{ name: "@arkenv/core", version: "1.0.0-rc.5" },
				execNpm,
			),
		).toMatchObject({
			ready: false,
			actual: "1.0.0-rc.4",
			expected: "1.0.0-rc.5",
			tag: "rc",
		});
	});

	it("treats a stable version as ready when latest points at it", () => {
		const execNpm = vi.fn(() => "1.0.0");
		expect(
			inspectPublishedPackage({ name: "arkenv", version: "1.0.0" }, execNpm),
		).toEqual({
			ready: true,
			actual: "1.0.0",
			expected: "1.0.0",
			tag: "latest",
		});
		expect(execNpm).toHaveBeenCalledWith([
			"view",
			"arkenv",
			"version",
			"--tag=latest",
		]);
	});

	it("treats a stable version as not ready while latest is still the previous one", () => {
		const execNpm = vi.fn(() => "1.0.0");
		expect(
			inspectPublishedPackage({ name: "arkenv", version: "1.0.1" }, execNpm),
		).toMatchObject({ ready: false, actual: "1.0.0", tag: "latest" });
	});

	it("treats a missing stable version as not ready", () => {
		const execNpm = vi.fn(() => {
			throw new Error("404 Not Found");
		});
		expect(
			inspectPublishedPackage({ name: "arkenv", version: "1.0.0" }, execNpm),
		).toMatchObject({
			ready: false,
			actual: null,
			expected: "1.0.0",
			tag: "latest",
		});
	});
});

describe("waitForPublishedPackages", () => {
	it("exits cleanly when no packages were published", async () => {
		const log = vi.fn();
		const execNpm = vi.fn(() => {
			throw new Error("should not query npm");
		});
		await expect(
			waitForPublishedPackages({
				packagesJson: "[]",
				execNpm,
				log,
			}),
		).resolves.toEqual({ status: "skipped", packages: [] });
		expect(execNpm).not.toHaveBeenCalled();
		expect(log.mock.calls.flat().join("\n")).toMatch(/nothing to wait for/i);
	});

	it("returns immediately when every published package is already resolvable", async () => {
		const execNpm = vi.fn((args) => {
			if (args.includes("--tag=rc")) return "1.0.0-rc.5";
			return "1.0.0";
		});
		await expect(
			waitForPublishedPackages({
				packagesJson:
					'[{"name":"@arkenv/core","version":"1.0.0-rc.5"},{"name":"arkenv","version":"1.0.0"}]',
				execNpm,
				sleep: async () => {
					throw new Error("should not sleep");
				},
			}),
		).resolves.toEqual({
			status: "ok",
			packages: [
				{ name: "@arkenv/core", version: "1.0.0-rc.5" },
				{ name: "arkenv", version: "1.0.0" },
			],
		});
	});

	it("retries after initial registry lag and then succeeds", async () => {
		let attempts = 0;
		const execNpm = vi.fn(() => {
			attempts += 1;
			return attempts === 1 ? "1.0.0-rc.4" : "1.0.0-rc.5";
		});
		const sleep = vi.fn(async () => {});
		await expect(
			waitForPublishedPackages({
				packagesJson: '[{"name":"@arkenv/core","version":"1.0.0-rc.5"}]',
				execNpm,
				sleep,
				intervalMs: 25,
				timeoutMs: 1000,
			}),
		).resolves.toMatchObject({ status: "ok" });
		expect(sleep).toHaveBeenCalledTimes(1);
		expect(sleep).toHaveBeenCalledWith(25);
		expect(execNpm).toHaveBeenCalledTimes(2);
	});

	it("fails with package, tag, and expected-vs-actual details on timeout", async () => {
		let now = 0;
		const execNpm = vi.fn(() => "1.0.0-rc.4");
		await expect(
			waitForPublishedPackages({
				packagesJson: '[{"name":"@arkenv/standard","version":"1.0.0-rc.5"}]',
				execNpm,
				now: () => now,
				sleep: async (ms) => {
					now += ms;
				},
				intervalMs: 10,
				timeoutMs: 20,
			}),
		).rejects.toThrow(
			/@arkenv\/standard@rc: expected 1\.0\.0-rc\.5, got 1\.0\.0-rc\.4/,
		);
	});
});

describe("parseArgs", () => {
	it("parses --packages", () => {
		expect(parseArgs(["--packages", "[]"])).toEqual({
			packagesJson: "[]",
			help: false,
		});
	});

	it("requires --packages", () => {
		expect(() => parseArgs([])).toThrow(/--packages/);
	});
});
