/**
 * A part of a file that holds JavaScript or TypeScript.
 */
export type CodeBlock = {
	code: string;
	language: "js" | "ts" | "tsx";
	/** 1-based line where the code starts in the file */
	startLine: number;
	/** 0-based column where the code starts on that line */
	startColumn: number;
};

type SplitSource = {
	blocks: CodeBlock[];
	/**
	 * Markup of a Vue, Svelte or Astro file. Everything else is replaced with
	 * spaces, so that positions stay the same.
	 */
	template?: string;
};

const SCRIPT_TAG = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
const FRONTMATTER = /^(\s*---)([\s\S]*?)\n---/;

function blank(text: string): string {
	return text.replace(/[^\n]/g, " ");
}

/**
 * Split a file into code that a parser can read and the markup around it.
 *
 * @param filePath Path of the file, used for its extension
 * @param source File contents
 * @returns The code blocks, plus the markup when the file has any
 */
export function splitSource(filePath: string, source: string): SplitSource {
	if (!/\.(?:vue|svelte|astro)$/.test(filePath)) {
		const language = /\.[cm]?ts$/.test(filePath)
			? "ts"
			: /\.[cm]?tsx$/.test(filePath)
				? "tsx"
				: "js";
		return {
			blocks: [{ code: source, language, startLine: 1, startColumn: 0 }],
		};
	}

	const blocks: CodeBlock[] = [];
	const addBlock = (
		code: string,
		start: number,
		language: CodeBlock["language"],
	) => {
		const before = source.slice(0, start);
		blocks.push({
			code,
			language,
			startLine: before.split("\n").length,
			startColumn: start - before.lastIndexOf("\n") - 1,
		});
	};

	let template = source;
	if (filePath.endsWith(".astro")) {
		template = template.replace(FRONTMATTER, (match, open: string, code) => {
			addBlock(code, open.length, "ts");
			return blank(match);
		});
	}
	template = template
		.replace(/<!--[\s\S]*?-->/g, blank)
		.replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, blank)
		.replace(SCRIPT_TAG, (match, attributes: string, code: string, offset) => {
			const start = offset + match.indexOf(">", 7 + attributes.length) + 1;
			const isTsx = /\blang=["']?[jt]sx\b/.test(attributes);
			addBlock(code, start, isTsx ? "tsx" : "ts");
			return blank(match);
		});

	return { blocks, template };
}
