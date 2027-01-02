import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { rewrite as rewriteModule } from "./rewrite";

const requireFromCompiler = createRequire(
	createRequire(import.meta.url).resolve("@ark/aot/package.json"),
);
/** Rewrite a module, leaving out the keywords that are written into each one. */
const rewrite = (code: string) =>
	rewriteModule(code, "env.ts", {
		MagicString: requireFromCompiler("magic-string"),
		parseSync: requireFromCompiler("oxc-parser").parseSync,
	})?.code.replace(
		/import \{ ArkErrors as __arkenvErrors, scope as __arkenvScopeOf.* : ctx\.base; /,
		"",
	);

describe("rewrite", () => {
	it("moves each schema to a type of its own, ahead of its statement", () => {
		expect(
			rewrite(
				`"use server";
import arkenv, { type } from "@arkenv/core";
export const env = arkenv({ PORT: type("number.port") }, { coerce: false });`,
			),
		).toMatchInlineSnapshot(`
			""use server";
			import arkenv, {  } from "@arkenv/core/precompiled";
			const __arkenvSchema0 = __arkenvScope.type({ PORT: __arkenvScope.type("number.port") }).onUndeclaredKey("delete"); export const env = arkenv(__arkenvSchema0, __arkenvSchema0.in.toJsonSchema({ fallback: __arkenvFallback }), __arkenvErrors, { coerce: false });"
		`);
	});

	it.each([
		"const load = (env) => ({ a: arkenv({ A }) });",
		"class Config { env = arkenv({ A }); }",
		"function load(env = arkenv({ A })) {}",
	])("keeps a schema that runs later where it is: %s", (statement) => {
		const [, line] =
			rewrite(`import arkenv from "@arkenv/core";\n${statement}`)?.split(
				"\n",
			) ?? [];
		expect(line).toMatch(
			/^(const load = \(env\) => |.* env = \(\(\) => |function load\(env = \(\(\) => )\{ const __arkenvSchema0 = /,
		);
	});

	it("leaves modules that only import types alone", () => {
		expect(
			rewrite(`import type { Infer } from "@arkenv/core"; export type A = 1;`),
		).toBeUndefined();
	});

	it("does not mistake other names for its imports", () => {
		const code = rewrite(
			`import { arkenv, type } from "@arkenv/core";
export const env = arkenv({ type: type("string") });
export const kind = env.type;`,
		);
		expect(code).toContain(`{ type: __arkenvScope.type("string") }`);
		expect(code).toContain("kind = env.type;");
	});

	it.each([
		["options held in a variable", "arkenv({ A: 'string' }, options)"],
		[
			"options with a spread",
			"arkenv({ A: 'string' }, { ...options, coerce: false })",
		],
		[
			"an onUndeclaredKey known only at runtime",
			"arkenv({ A: 'string' }, { onUndeclaredKey: mode })",
		],
		["arkenv passed as a value", "schemas.map(arkenv)"],
	])("fails the build for %s", (_, call) => {
		expect(() =>
			rewrite(
				`import arkenv from "@arkenv/core";\nexport const env = ${call};`,
			),
		).toThrow(/^env\.ts:2 /);
	});

	it("fails the build for a re-export, whose calls it can't see", () => {
		expect(() => rewrite(`export { arkenv } from "@arkenv/core";`)).toThrow(
			"re-exports @arkenv/core",
		);
	});
});
