/**
 * Matches the sensitive words in a name, once camelCase words are separated by
 * `_`. `PWD` only counts as part of a longer name, because on its own it's the
 * shell's current directory.
 *
 * @see {@link shouldRedact}
 */
const SENSITIVE_PATTERN =
	/secret|token|password|api_?key|(_|^)(key|pass|auth)(_|$)|_pwd|pwd_|jwt|cert|credential|(database|db)_url/i;

/**
 * Matches the login in a URL, such as `//user:password@`. Everything after the
 * first `:` up to the last `@` counts, because a password with an unescaped `/`,
 * `@` or space is a common reason for a URL to be invalid. The scheme isn't
 * checked, so that a mistyped one doesn't show the password. A login that's
 * already redacted is skipped, so that a second pass keeps the text after it.
 */
const URL_LOGIN_PATTERN = /\/\/(?!\[RED)[^\s/:]*(:.*)?@/gs;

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
 * unless they are explicitly marked as public (e.g., matching 'public'). Names can be in
 * snake_case or camelCase.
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
		.some(
			(part) =>
				SENSITIVE_PATTERN.test(part.replace(/\B[A-Z][a-z]/g, "_$&")) &&
				!/public/i.test(part),
		);
}

/**
 * Replace the login in each URL in a text, keeping the scheme and host.
 *
 * @param text The text, such as a message or a value
 * @param debugSecrets Programmatic override option for debugging secrets
 * @returns The text, unchanged if it has no login or debug secrets mode is on
 */
export const redactUrls = (text: string, debugSecrets?: boolean): string =>
	isDebugSecrets(debugSecrets)
		? text
		: text.replace(URL_LOGIN_PATTERN, "//[REDACTED]@");

/**
 * Check if the value at a path has to be kept out of errors and logs.
 *
 * @param path The environment variable name/path under validation
 * @param debugSecrets Programmatic override option for debugging secrets
 * @param value The value, to also check for a URL with a login in it at any depth
 * @returns Whether the path or value is sensitive and debug secrets mode is off
 */
export function isRedacted(
	path: string,
	debugSecrets?: boolean,
	value?: unknown,
): boolean {
	if (isDebugSecrets(debugSecrets)) return false;
	try {
		return (
			shouldRedact(path) ||
			`${JSON.stringify(value)}`.search(URL_LOGIN_PATTERN) >= 0
		);
	} catch {
		// The value can't be searched, such as an object that contains itself
		return true;
	}
}

/**
 * Remove a sensitive value, or the login of a URL, from a validator's own message.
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
 * @returns The message, with each value replaced, or only the logins in it if the path isn't sensitive
 */
export function redactValues(
	message: string,
	path: string,
	values: readonly unknown[],
	debugSecrets?: boolean,
): string {
	if (isDebugSecrets(debugSecrets)) return message;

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
		? message.replace(new RegExp(pattern, "gi"), (value) =>
				shouldRedact(path) ? "[REDACTED]" : redactUrls(value),
			)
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

	if (typeof val === "string") return redactUrls(JSON.stringify(val), debug);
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
