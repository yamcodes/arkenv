/**
 * Indent each line of a string by a given amount
 * @param str - The string to indent
 * @param amt - The amount to indent by, defaults to 2
 * @returns The indented string
 */
export const indent = (str: string, amt = 2) =>
	str
		.split("\n")
		.map((line) => `${" ".repeat(amt)}${line}`)
		.join("\n");
