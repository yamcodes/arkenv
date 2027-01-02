import { ArkEnvError } from "@repo/utils";
import type { ArkError, ArkErrors } from "arktype";
import type { ArkEnvConfig } from "@/arkenv";
import { validate } from "@/arktype/validate";
import { describeError } from "./describe-error";

/*
 * What a compiled `env.ts` loads in place of `@arkenv/core`. Nothing here may
 * import `arktype`, whose parser a precompiled program leaves out, or
 * `arktype/runtime`, since ArkType's own bundler plugin refuses packages that
 * do. So the compiled module passes in the class that tells errors apart.
 */

/**
 * Validate the environment with what the build wrote for a schema.
 *
 * @param schema The validator ArkType's compiler wrote for the schema
 * @param jsonSchema The JSON Schema of the schema's input, which tells what to coerce
 * @param Errors The class of the errors the validator returns
 * @param config The evaluation configuration
 * @returns The parsed environment variables
 * @throws An `ArkEnvError` if the environment variables are invalid
 */
export const arkenv = (
	schema: (data: unknown) => unknown,
	jsonSchema: unknown,
	Errors: new (...args: never[]) => unknown,
	config: ArkEnvConfig = {},
): unknown => {
	const { properties = {}, required = [] } = jsonSchema as {
		properties?: object;
		required?: string[];
	};
	return validate(
		(data) => {
			const result = schema(data);
			if (!(result instanceof Errors)) return result;
			// `validate` reads only the issues of what has ArkType's mark
			const { issues } = result as ArkErrors & { issues: readonly ArkError[] };
			return {
				" arkKind": "errors",
				issues: issues.map((error) => describeError(error, jsonSchema)),
			};
		},
		() => jsonSchema,
		// What the schema lets be missing isn't in the JSON Schema's `required`
		Object.keys(properties)
			.filter((key) => !required.includes(key))
			.map((key) => ({ key })),
		config,
	);
};

export { ArkEnvError };
export default arkenv;
