/**
 * Write each part of a schema JSON Schema can't express as its base, except a
 * number literal JSON can't hold, like `number.Infinity`, which is a number so
 * it's still coerced. ArkType 2 wrote one as `const: Infinity`, and ArkType 3
 * passes it to the `unit` fallback with an empty base.
 *
 * `Date` gets a `type` that JSON Schema doesn't have, so that a variable with
 * `string.date | Date` becomes a `Date`.
 *
 * `@arkenv/build` writes this function's source into the modules it compiles, so
 * it can't use anything from outside it.
 *
 * @param ctx The fallback context ArkType passes
 * @returns The JSON Schema to write in its place
 */
export const jsonSchemaFallback = (ctx: {
	code: string;
	base: unknown;
	unit?: unknown;
}) =>
	typeof ctx.unit === "number"
		? { ...(ctx.base as object), type: "number" }
		: ctx.code === "date"
			? { type: "date" }
			: ctx.base;
