/**
 * Turn the strings that a JSON Schema describes as dates into `Date` objects.
 *
 * Kept apart from the other coercion because a date `format` is ambiguous:
 * `zod-to-json-schema` writes Zod v3's `z.date()` and `z.string().datetime()`
 * the same way. The caller has to check which one the validator accepts.
 *
 * @param node The JSON Schema of the value
 * @param value The value, with any list or object already parsed
 * @returns The value itself when it has no dates, or a copy with `Date` objects
 * @internal
 */
export const coerceDates = (node: any, value: any): any => {
	if (!node || !value) return value;
	let result = value;
	if (typeof value === "string" && /^date(-time)?$/.test(node.format)) {
		const date = new Date(value);
		if (!Number.isNaN(date.getTime())) result = date;
	} else if (typeof value === "object") {
		const isArray = Array.isArray(value);
		for (const key of Object.keys(value)) {
			const child = isArray
				? Array.isArray(node.items)
					? node.items[key]
					: node.items
				: node.properties?.[key];
			const item = coerceDates(child, value[key]);
			if (item === value[key]) continue;
			// Copy only when a value changes
			if (result === value) result = isArray ? [...value] : { ...value };
			result[key] = item;
		}
	}
	for (const branch of [node.anyOf, node.allOf, node.oneOf].flat()) {
		result = coerceDates(branch, result);
	}
	return result;
};
