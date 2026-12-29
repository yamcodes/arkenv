import { describe, expect, it } from "vitest";
import { code } from "@/shared/visuals";
import type { ScaffoldingPlan } from "./plan";
import { getInstallCommand, getNextStepsNote } from "./utils";

describe("scaffold utils", () => {
	describe("getInstallCommand", () => {
		it("returns pnpm add when dependencies are present", () => {
			expect(getInstallCommand("pnpm", ["arkenv"])).toEqual([
				"pnpm",
				["add", "--ignore-workspace-root-check", "arkenv"],
			]);
		});

		it("returns pnpm install when no dependencies are present", () => {
			expect(getInstallCommand("pnpm", [])).toEqual(["pnpm", ["install"]]);
		});

		it("returns yarn add when dependencies are present", () => {
			expect(getInstallCommand("yarn", ["arkenv"])).toEqual([
				"yarn",
				["add", "arkenv"],
			]);
		});

		it("returns yarn install when no dependencies are present", () => {
			expect(getInstallCommand("yarn", [])).toEqual(["yarn", ["install"]]);
		});

		it("returns bun add when dependencies are present", () => {
			expect(getInstallCommand("bun", ["arkenv"])).toEqual([
				"bun",
				["add", "arkenv"],
			]);
		});

		it("returns bun install when no dependencies are present", () => {
			expect(getInstallCommand("bun", [])).toEqual(["bun", ["install"]]);
		});

		it("returns nub add when dependencies are present", () => {
			expect(getInstallCommand("nub", ["arkenv"])).toEqual([
				"nub",
				["add", "--ignore-workspace-root-check", "arkenv"],
			]);
		});

		it("returns nub install when no dependencies are present", () => {
			expect(getInstallCommand("nub", [])).toEqual(["nub", ["install"]]);
		});

		it("returns npm install when dependencies are present", () => {
			expect(getInstallCommand("npm", ["arkenv"])).toEqual([
				"npm",
				["install", "arkenv"],
			]);
		});

		it("returns npm install when no dependencies are present", () => {
			expect(getInstallCommand("npm", [])).toEqual(["npm", ["install"]]);
		});

		it("falls back to npm install for unknown package managers", () => {
			expect(getInstallCommand("unknown-pm", ["arkenv"])).toEqual([
				"npm",
				["install", "arkenv"],
			]);
		});
	});

	describe("getNextStepsNote", () => {
		const basePlan: ScaffoldingPlan = {
			cwd: ".",
			files: [],
			metadata: {
				displayPath: "./src/env.ts",
				framework: "vanilla",
				validator: "arktype",
				packageManager: "pnpm",
				importPath: "./src/env",
				mode: "existing",
			},
		};

		it("recommends the manual skill install when the skill is absent", () => {
			const note = getNextStepsNote(basePlan);
			expect(note.title).toBe("Next steps");
			expect(note.message).toContain(
				`(Recommended) Install the AI skill: ${code("npx skills add yamcodes/arkenv")}`,
			);
		});

		it("omits the skill recommendation when the skill is already present", () => {
			const note = getNextStepsNote({
				...basePlan,
				metadata: { ...basePlan.metadata, skillDetected: true },
			});
			expect(note.message).not.toContain("Install the AI skill");
			expect(note.message).not.toContain("skills add");
		});

		it("returns vite-specific instructions", () => {
			const plan: ScaffoldingPlan = {
				...basePlan,
				metadata: {
					...basePlan.metadata,
					framework: "vite",
				},
			};
			const note = getNextStepsNote(plan);
			expect(note.message).toContain(
				`Check ${code("./src/env.ts")} and refine your environment schema.`,
			);
			expect(note.message).toContain(
				`Import and use: ${code('import { env } from "./src/env"')}`,
			);
		});

		it("returns bun-fullstack-specific instructions", () => {
			const plan: ScaffoldingPlan = {
				...basePlan,
				metadata: {
					...basePlan.metadata,
					framework: "bun-fullstack",
				},
			};
			const note = getNextStepsNote(plan);
			expect(note.message).toContain(
				`Import and use: ${code('import { env } from "./src/env"')}`,
			);
		});

		it("returns nextjs-specific instructions with codegen enabled", () => {
			const plan: ScaffoldingPlan = {
				...basePlan,
				metadata: {
					...basePlan.metadata,
					framework: "nextjs",
					disableCodegen: false,
				},
			};
			const note = getNextStepsNote(plan);
			expect(note.message).toContain(
				`Wrap your Next.js config with ${code("withArkEnv")} inside ${code("next.config.ts")}`,
			);
			expect(note.message).toContain(
				code('import { withArkEnv } from "@arkenv/nextjs/config";'),
			);
			expect(note.message).toContain(
				code("export default withArkEnv(nextConfig);"),
			);
			expect(note.message).toContain(
				`Import and use: ${code('import { env } from "./src/env"')}`,
			);
		});

		it("points Zod Next.js setup at the standard config entry", () => {
			const plan: ScaffoldingPlan = {
				...basePlan,
				metadata: {
					...basePlan.metadata,
					framework: "nextjs",
					validator: "zod",
					disableCodegen: false,
				},
			};
			const note = getNextStepsNote(plan);
			expect(note.message).toContain(
				code('import { withArkEnv } from "@arkenv/nextjs/standard/config";'),
			);
		});

		it("omits withArkEnv instruction when nextjs config is bootstrapped", () => {
			const plan: ScaffoldingPlan = {
				...basePlan,
				metadata: {
					...basePlan.metadata,
					framework: "nextjs",
					disableCodegen: false,
				},
			};
			const note = getNextStepsNote(plan, true);
			expect(note.message).not.toContain("withArkEnv");
			expect(note.message).toContain(
				`Import and use: ${code('import { env } from "./src/env"')}`,
			);
		});

		it("returns nextjs-specific instructions with codegen disabled", () => {
			const plan: ScaffoldingPlan = {
				...basePlan,
				metadata: {
					...basePlan.metadata,
					framework: "nextjs",
					disableCodegen: true,
				},
			};
			const note = getNextStepsNote(plan);
			expect(note.message).not.toContain("withArkEnv");
			expect(note.message).toContain(
				`Import and use: ${code('import { env } from "./src/env"')}`,
			);
		});

		it("returns default instructions for vanilla framework", () => {
			const note = getNextStepsNote(basePlan);
			expect(note.message).toContain(
				`Import and use: ${code('import { env } from "./src/env"')}`,
			);
		});

		it("omits schema and import steps when no schema file is known", () => {
			const plan: ScaffoldingPlan = {
				...basePlan,
				metadata: {
					framework: "vanilla",
					validator: "arktype",
					packageManager: "pnpm",
					mode: "new",
					example: "with-bun",
				},
			};
			const note = getNextStepsNote(plan);
			expect(note.message).not.toContain("refine your environment schema");
			expect(note.message).not.toContain("Import and use");
			expect(note.message).toBe(
				`1. (Recommended) Install the AI skill: ${code("npx skills add yamcodes/arkenv")}\n`,
			);
		});

		it("returns an empty message when no schema file is known and the skill is detected", () => {
			const plan: ScaffoldingPlan = {
				...basePlan,
				metadata: {
					framework: "vanilla",
					validator: "arktype",
					packageManager: "pnpm",
					mode: "new",
					example: "with-bun",
					skillDetected: true,
				},
			};
			const note = getNextStepsNote(plan);
			expect(note.message).toBe("");
		});
	});
});
