import { type ArkError, ArkErrors } from "arktype";
import type { ArkEnvConfig } from "@/arkenv";
import { validate } from "@/arktype/validate";
import { describeError } from "./describe-error";

/**
 * Validate the environment with what the build wrote for a schema.
 *
 * @param schema The validator ArkType's compiler wrote for the schema
 * @param jsonSchema The JSON Schema of the schema's input, which tells what to coerce
 * @param config The evaluation configuration
 * @returns The parsed environment variables
 * @throws An `ArkEnvError` if the environment variables are invalid
 */
export const validatePrecompiled = (
	schema: (data: unknown) => unknown,
	jsonSchema: unknown,
	config: ArkEnvConfig = {},
): unknown =>
	validate(
		(data) => {
			const result = schema(data);
			if (!(result instanceof ArkErrors)) return result;
			// `validate` tells errors by their kind, and reads only their issues
			const { issues } = result as unknown as { issues: readonly ArkError[] };
			return {
				" arkKind": "errors",
				issues: issues.map((error) => describeError(error, jsonSchema)),
			};
		},
		() => ({ schema: jsonSchema, hasSchema: true }),
		config,
	);
