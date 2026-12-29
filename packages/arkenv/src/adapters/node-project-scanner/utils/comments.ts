/** A string, a template literal, or a comment. */
const STRING_OR_COMMENT =
	/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\[\s\S])*`|\/\*[\s\S]*?\*\/|\/\/.*/g;

/**
 * Remove comments from JavaScript or TypeScript, for checks that only search
 * the text. It leaves strings alone, so URLs and globs stay whole.
 *
 * @param code Source code
 * @returns The code without its comments
 */
export function stripComments(code: string): string {
	return code.replace(STRING_OR_COMMENT, (match) =>
		match.startsWith("/") ? " " : match,
	);
}
