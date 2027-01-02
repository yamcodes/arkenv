import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import packageJson from "./package.json";

const lockfile = readFileSync(
	path.join(path.dirname(fileURLToPath(import.meta.url)), "../../nub.lock"),
	"utf8",
);

const resolvedSnapshots = (name: string) =>
	lockfile
		.split(/\r?\n/)
		.filter(
			(line) =>
				line.startsWith(`  ${name}@`) &&
				line.includes("(") &&
				line.endsWith(":"),
		);

const snapshotVersions = (name: string) => [
	...new Set(
		resolvedSnapshots(name).map((line) => {
			const version = line.slice(`  ${name}@`.length).split("(")[0];
			return version;
		}),
	),
];

describe("www package scripts", () => {
	it("keeps next dev as the only long-lived process", () => {
		expect(packageJson.scripts.dev).toBe("next dev");
		expect(packageJson.scripts.dev).not.toContain("conc");
	});

	it("does not run a video pipeline before next dev", () => {
		expect(packageJson.scripts).not.toHaveProperty("video:sync");
		expect(packageJson.scripts.predev).not.toContain("video");
	});
});

describe("www Vitest dependency graph", () => {
	const deps = {
		...packageJson.dependencies,
		...packageJson.devDependencies,
	};

	it("does not depend on Babel or styled-jsx for tests", () => {
		expect(deps).not.toHaveProperty("@babel/core");
		expect(deps).not.toHaveProperty("@rolldown/plugin-babel");
		expect(deps).not.toHaveProperty("styled-jsx");
		expect(deps).not.toHaveProperty("babel-plugin-react-compiler");
	});

	it("keeps a single fumadocs version after dropping www Babel", () => {
		const versions = snapshotVersions("fumadocs-core");
		expect(versions).toHaveLength(1);
		expect(snapshotVersions("fumadocs-ui")).toEqual(versions);
	});

	it("resolves Next >= 16.4.0 so Windows Turbopack builds accept extended store paths", () => {
		const versions = snapshotVersions("next");
		expect(versions).toHaveLength(1);
		for (const version of versions) {
			const [major = 0, minor = 0] = version
				.split(".")
				.map((part) => Number.parseInt(part, 10));
			expect(
				major > 16 || (major === 16 && minor >= 4),
				`next@${version} must be >= 16.4.0 (Next 16.4.0 removed the Turbopack toPath Windows store-path throw)`,
			).toBe(true);
		}
	});
});
