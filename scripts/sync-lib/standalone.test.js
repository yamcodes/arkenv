import { describe, expect, it } from "vitest";
import { updateArkenvVersions } from "./standalone.js";

describe("updateArkenvVersions", () => {
	it("updates only ArkEnv packages", () => {
		const pkg = {
			name: "arkenv-example-with-zod",
			dependencies: { "@arkenv/standard": "1.0.0-rc.5", zod: "^4.3.5" },
			devDependencies: { arkenv: "^1.0.0", typescript: "^7.1.2" },
		};

		expect(
			updateArkenvVersions(pkg, {
				getWorkspacePackageVersion: () => "1.0.1",
				lookupPublished: () => "1.0.1",
			}),
		).toEqual({
			name: "arkenv-example-with-zod",
			dependencies: { "@arkenv/standard": "^1.0.1", zod: "^4.3.5" },
			devDependencies: { arkenv: "^1.0.1", typescript: "^7.1.2" },
		});
	});

	it("keeps a version it cannot find in the workspace", () => {
		const pkg = { dependencies: { "@arkenv/unknown": "^1.0.0" } };

		expect(
			updateArkenvVersions(pkg, { getWorkspacePackageVersion: () => null }),
		).toEqual(pkg);
	});
});
