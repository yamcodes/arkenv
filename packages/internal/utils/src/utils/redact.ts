/**
 * Regex pattern matching sensitive environment variable names.
 *
 * Matches keywords commonly associated with secrets (e.g. secret, key, token,
 * password, pass, auth, jwt, cert, credential, db_url). Excludes public keys
 * via the `shouldRedact` helper.
 *
 * @see {@link shouldRedact}
 */
const SENSITIVE_PATTERN =
	/secret|token|(_|^)(key|password|pass|auth)(_|$)|jwt|cert|credential|(database|db)_url/i;

/**
 * Check if debug secrets mode is enabled.
 *
 * Debug secrets mode can be enabled programmatically via the `debugSecrets` config option,
 * or globally by setting the `ARKENV_DEBUG_SECRETS` environment variable to `"true"` or `"1"`.
 *
 * @param configSecrets Programmatic override option for debugging secrets
 * @returns A boolean indicating if debug secrets mode is active
 */
export function isDebugSecrets(configSecrets?: boolean): boolean {
	if (configSecrets !== undefined) return configSecrets;
	if (typeof process === "undefined") return false;
	const val = process.env.ARKENV_DEBUG_SECRETS;
	return val === "true" || val === "1";
}

/**
 * Determine if an environment variable path matches sensitive keyword patterns.
 *
 * By default, environment variables that contain sensitive keywords (e.g. 'secret', 'key',
 * 'token', 'password', 'auth', 'jwt', 'cert', 'credential', 'db_url') are flagged for redaction,
 * unless they are explicitly marked as public (e.g., matching 'public').
 *
 * Each part of a nested path, such as `API_KEY.url` or `API_KEY[0]`, is checked on its own.
 *
 * Redaction prevents sensitive values from being logged or printed to the terminal
 * when environment validation fails.
 *
 * @param path The environment variable name/path under validation
 * @returns A boolean indicating if the path is sensitive and should be redacted
 */
export function shouldRedact(path: string): boolean {
	return path
		.split(/[.[]/)
		.some((part) => SENSITIVE_PATTERN.test(part) && !/public/i.test(part));
}

/**
 * Check if the value at a path has to be kept out of errors and logs.
 *
 * @param path The environment variable name/path under validation
 * @param debugSecrets Programmatic override option for debugging secrets
 * @returns Whether the path is sensitive and debug secrets mode is off
 */
export const isRedacted = (path: string, debugSecrets?: boolean): boolean =>
	!isDebugSecrets(debugSecrets) && shouldRedact(path);

/**
 * Remove a sensitive value from a validator's own message.
 *
 * Some validators write the value into the message, such as Valibot's
 * `Invalid URL: Received "…"`. Values of up to three characters are only
 * replaced as whole words, so that they don't break up the rest of the message.
 *
 * Also matches the value trimmed, in another case, or JSON-escaped. A value that
 * a schema transforms in any other way can't be recognized.
 *
 * @param message The message from the validator
 * @param path The environment variable name/path under validation
 * @param values The forms the value can take, with the original value first
 * @param debugSecrets Programmatic override option for debugging secrets
 * @returns The message, with each value replaced if the path is sensitive
 */
export function redactValues(
	message: string,
	path: string,
	values: readonly unknown[],
	debugSecrets?: boolean,
): string {
	if (!isRedacted(path, debugSecrets)) return message;

	const pattern = values
		.filter((v) => typeof v !== "object" && v !== undefined)
		.flatMap((v) => {
			const text = String(v);
			return [text, text.trim()].flatMap((t) => [
				t,
				JSON.stringify(t).slice(1, -1),
			]);
		})
		.filter((text) => text.trim())
		.map((text) => {
			const escaped = text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
			return text.length > 3 ? escaped : `(?<!\\w)${escaped}(?!\\w)`;
		})
		.join("|");

	return pattern
		? message.replace(new RegExp(pattern, "gi"), "[REDACTED]")
		: message;
}

/**
 * Safely format and serialize an environment value for error reporting.
 *
 * Serializes primitive values and objects while redacting sensitive values if debugSecrets is disabled.
 * Limits object and array serialization to the first 3 keys/elements to prevent excessively large log outputs.
 *
 * @param val The raw received environment variable value
 * @param path The variable name/path under validation
 * @param options Configuration options, including debugSecrets override
 * @returns The formatted string representation of the value
 */
export function safeStringify(
	val: unknown,
	path: string,
	options?: { debugSecrets?: boolean },
): string {
	const debug = isDebugSecrets(options?.debugSecrets);

	if (val === undefined) return "missing";
	if (val === null) return "null";

	if (!debug && shouldRedact(path)) {
		return "[REDACTED]";
	}

	if (typeof val === "string") return JSON.stringify(val);
	if (
		typeof val === "number" ||
		typeof val === "boolean" ||
		typeof val === "bigint"
	) {
		return String(val);
	}
	if (typeof val === "symbol") return val.toString();
	if (typeof val === "function") return "[Function]";

	if (val && typeof val === "object") {
		try {
			if (Array.isArray(val)) {
				const res = val.slice(0, 3).map((x) => safeStringify(x, path, options));
				if (val.length > 3) res.push(`...(+${val.length - 3} more)`);
				return `[${res.join(", ")}]`;
			}
			const keys = Object.keys(val);
			const res = keys
				.slice(0, 3)
				.map((k) => `${k}: ${safeStringify((val as any)[k], path, options)}`);
			if (keys.length > 3) res.push(`...(+${keys.length - 3} more)`);
			return `{ ${res.join(", ")} }`;
		} catch {
			return Object.prototype.toString.call(val);
		}
	}

	return String(val);
}
