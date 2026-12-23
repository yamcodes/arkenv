import { createShikiHighlighter } from "fumadocs-core/highlight/shiki";
import { createHighlighter } from "shiki";

/**
 * Shared Shiki highlighter for docs MDX, Twoslash, and type tables.
 *
 * Fumadocs 17 defaults to Highlights; ArkEnv keeps Shiki so TextMate
 * high-contrast themes and Twoslash transformers stay in place.
 */
export const highlighter = createShikiHighlighter(
	() => createHighlighter({ themes: [], langs: [] }),
	{
		themes: {
			light: "github-light-high-contrast",
			dark: "github-dark-high-contrast",
		},
		defaultColor: false,
	},
);
