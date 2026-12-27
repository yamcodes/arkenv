/**
 * Matches the sensitive words in a name, once camelCase words are separated by
 * `_`. `PWD` only counts as part of a longer name, because on its own it's the
 * shell's current directory. The name of a query parameter comes with the `?` or
 * `&` before it, so there `pwd` counts too, and its words can be separated by `-`.
 *
 * @see {@link shouldRedact}
 */
const SENSITIVE_PATTERN =
	/secret|token|password|api_?key|(_|\b)(key|pass|auth)(_|\b)|[_\W]pwd|pwd_|jwt|cert|credential|(database|db)[_-]url/i;

/**
 * Matches the login in a URL, in one of two ways:
 *
 * - Everything after the `//` up to the last `@`, such as `//user:password@`,
 *   because a password with an unescaped `/`, `@` or space is a common reason for
 *   a URL to be invalid. Without a `:`, a `/` or space ends the login, so that
 *   `https://example.com/@user` is still shown. A `:` before `//` belongs to the
 *   next URL.
 * - With no `@`, what follows the `:` up to a space or `"`, such as
 *   `//user:password`, unless it's a port. The part before the `:` is captured
 *   and stays, because it can also be the host of a URL with a mistyped port.
 *
 * The first lookahead skips a login that's already redacted, so that a second
 * pass keeps the text after it, and a port followed by a path with an `@` right
 * after a `/`, such as `//localhost:3000/@user`.
 *
 * The scheme isn't checked, so that a mistyped one doesn't show the password.
 */
const URL_LOGIN_PATTERN =
	/\/\/(?!\[REDACTED|[^\s/:]+:\d{1,5}\/([^@\s"]*\/)?@(?![^\s"]*@))(?:(?:[^:]*:(?!\/\/).*|[^\s/]*)(?=@)|([^\s/:?#[]*:)(?!\[REDACTED|\d{0,5}([/?#,;"']|\W*(\s|$)))[^\s"]+)/gs;

/**
 * Matches a query parameter, with its name captured. Also matches parameters
 * after a `#`, and after a `;` as in SQL Server's JDBC URLs. In a value, these
 * two and a `?`, which starts the query of a nested URL, only end it when another
 * `name=` follows, because they can also be unescaped characters of a password.
 */
const URL_PARAMETER_PATTERN =
	/([?&;#][^=?&;#\s]+=)(?:[^?&;#\s"]|[?;#](?![^=?&;#\s]+=))+/g;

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
 * Replace the login in each URL in a text, and the value of each query parameter
 * with a sensitive name. The scheme, host and other parameters stay.
 *
 * @param text The text, such as a message or a value
 * @param debugSecrets Programmatic override option for debugging secrets
 * @returns The text, unchanged if it has no such secret or debug secrets mode is on
 */
export const redactUrls = (text: string, debugSecrets?: boolean): string =>
	isDebugSecrets(debugSecrets)
		? text
		: text
				.replace(URL_LOGIN_PATTERN, "//$2[REDACTED]")
				.replace(URL_PARAMETER_PATTERN, (match, name) =>
					shouldRedact(name) ? `${name}[REDACTED]` : match,
				);

/**
 * Check if the value at a path has to be kept out of errors and logs.
 *
 * @param path The environment variable name/path under validation
 * @param debugSecrets Programmatic override option for debugging secrets
 * @param value The value, to also check for a URL with a secret in it at any depth
 * @returns Whether the path or value is sensitive and debug secrets mode is off
 */
export function isRedacted(
	path: string,
	debugSecrets?: boolean,
	value?: unknown,
): boolean {
	if (isDebugSecrets(debugSecrets)) return false;
	try {
		const text = `${JSON.stringify(value)}`;
		return shouldRedact(path) || redactUrls(text, false) !== text;
	} catch {
		// The value can't be searched, such as an object that contains itself
		return true;
	}
}

/**
 * Remove a sensitive value, or the secrets in a URL, from a validator's own message.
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
 * @returns The message, with each value replaced, or only the secrets in its URLs if the path isn't sensitive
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
				shouldRedact(path) ? "[REDACTED]" : redactUrls(value, false),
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
	if (typeof val === "function") return "[Function]";

	if (typeof val === "object") {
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
