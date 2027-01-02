/**
 * Attempt to coerce a value to a number.
 *
 * If the input is already a number, returns it unchanged.
 * If the input is a string that can be parsed as a number, returns the parsed number.
 * Otherwise, returns the original value unchanged.
 *
 * @internal
 * @param s - The value to coerce
 * @returns The coerced number or the original value
 */
export const coerceNumber = (s: unknown) => {
	if (typeof s !== "string" || !s.trim()) return s;
	const n = Number(s);
	return Number.isNaN(n) && s.trim() !== "NaN" ? s : n;
};

/**
 * Attempt to coerce a value to a boolean.
 *
 * Convert the strings "true" and "false" to their boolean equivalents.
 * All other values are returned unchanged.
 *
 * @internal
 * @param s - The value to coerce
 * @returns The coerced boolean or the original value
 */
export const coerceBoolean = (s: unknown) => {
	if (s === "true") return true;
	if (s === "false") return false;
	return s;
};

/**
 * Parse a string as JSON.
 *
 * @internal
 * @param s - The string to parse
 * @returns The parsed JSON, or the original string if it isn't valid JSON
 */
export const parseJson = (s: string) => {
	try {
		return JSON.parse(s.trim());
	} catch {
		return s;
	}
};

/**
 * Attempt to parse a value as JSON.
 *
 * If the input is a string that starts with `{` or `[` and can be parsed as JSON,
 * returns the parsed object or array. Otherwise, returns the original value unchanged.
 *
 * @internal
 * @param s - The value to parse
 * @returns The parsed JSON or the original value
 */
export const coerceJson = (s: unknown) =>
	typeof s === "string" && /^\s*[{[]/.test(s) ? parseJson(s) : s;

/**
 * Attempt to coerce a value to a `Date`.
 *
 * @internal
 * @param s - The value to coerce
 * @returns The `Date`, or the original value if it isn't a valid date string
 */
export const coerceDate = (s: unknown) => {
	if (typeof s !== "string") return s;
	const date = new Date(s);
	return Number.isNaN(+date) ? s : date;
};

/**
 * Attempt to coerce a value to a `Date`.
 *
 * @internal
 * @param s - The value to coerce
 * @returns The `Date`, or the original value if it isn't a valid date string
 */
export const coerceDate = (s: unknown) => {
	if (typeof s !== "string") return s;
	const date = new Date(s);
	return Number.isNaN(+date) ? s : date;
};
