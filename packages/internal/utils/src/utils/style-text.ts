/**
 * Cross-platform text styling utility
 * Uses ANSI colors in Node environments, plain text in browsers
 * Respects NO_COLOR, CI environment variables, and TTY detection
 */

// ANSI color codes for Node environments
const colors = {
	red: "\x1b[31m",
	yellow: "\x1b[33m",
	cyan: "\x1b[36m",
	reset: "\x1b[0m",
} as const;

type ProcessLike = {
	env?: NodeJS.ProcessEnv;
	versions?: { node?: string | null } | null;
	stdout?: { isTTY?: boolean } | null;
};

/**
 * Resolve `process` without writing Node version or stdout member expressions.
 * Next.js edge bundling flags those as unsupported Node APIs.
 */
function getProcess(): ProcessLike | undefined {
	try {
		const proc = Reflect.get(globalThis, "process") as ProcessLike | undefined;
		if (proc && typeof proc === "object") return proc;
	} catch {
		// Edge / browser: `process` may be a restricted getter.
	}
	return undefined;
}

/**
 * Check if colors should be disabled based on environment
 * Always disabled outside Node, such as in browsers. Checked dynamically to
 * allow for testing with mocked globals.
 * Respects NO_COLOR, CI environment variables, and TTY detection
 */
const shouldDisableColors = () => {
	const proc = getProcess();
	return (
		!proc?.versions?.node ||
		// https://no-color.org/
		proc.env?.NO_COLOR !== undefined ||
		proc.env?.CI !== undefined ||
		(proc.stdout && !proc.stdout.isTTY)
	);
};

/**
 * Style text with color. Uses ANSI codes in Node, plain text in browsers.
 * @param color - The color to apply
 * @param text - The text to style
 * @returns Styled text in Node (if colors enabled), plain text otherwise
 */
export const styleText = (
	color: "red" | "yellow" | "cyan",
	text: string,
): string => {
	return shouldDisableColors()
		? text
		: `${colors[color]}${text}${colors.reset}`;
};
