import type { autocomplete } from "@ark/util";
import * as SimpleIcons from "@icons-pack/react-simple-icons";
import {
	loader,
	type MetaData,
	type PageData,
	type StaticSource,
} from "fumadocs-core/source";
import { pageSchema } from "fumadocs-core/source/schema";
import { defineCollections, defineDocs } from "fumadocs-mdx/macro";
import { icons } from "lucide-react";
import { createElement } from "react";
import { z } from "zod";
import { NewBadge, UpdatedBadge } from "~/components/ui/new-badge";
import { resolveBlogPostDate } from "./blog-date";
import { isPublishedBlogPage } from "./blog-published";

export type IconName = keyof typeof icons | "New" | "Updated";

export const SITE_URL = "https://arkenv.js.org";

/**
 * Restate the source generic so `loader()` keeps `body`, `toc`, and frontmatter.
 *
 * Isolated `fumadocs-core` peer copies make `toFumadocsSource()` opaque to
 * `loader()` inference, which otherwise falls back to default `PageData`.
 *
 * @param source Fumadocs source produced by a Macro collection
 * @returns The same source with page and meta generics preserved
 */
function loaderSource<Page extends PageData, Meta extends MetaData>(
	source: StaticSource<{ pageData: Page; metaData: Meta }>,
): StaticSource<{ pageData: Page; metaData: Meta }> {
	return source;
}

const docs = defineDocs({
	dir: "content/docs",
	docs: {
		files: ["**/*.{md,mdx}", "!**/README.md"],
		async: false,
		postprocess: {
			includeProcessedMarkdown: true,
		},
	},
});

const blogPosts = defineCollections({
	type: "doc",
	dir: "content/blog",
	async: false,
	schema: ({ path: filePath }) =>
		pageSchema
			.extend({
				author: z.string(),
				authorGithub: z.string().optional(),
				/** Optional override; defaults to the file's git commit date. */
				date: z.string().date().or(z.date()).optional(),
				draft: z.boolean().optional(),
			})
			.transform((data) => ({
				...data,
				date: resolveBlogPostDate(data.date, filePath),
			})),
});

export const source = loader(
	loaderSource<(typeof docs)["docs"][number], (typeof docs)["meta"][number]>(
		docs.toFumadocsSource(),
	),
	{
		baseUrl: "/docs",
		icon(icon?: autocomplete<IconName>) {
			if (!icon) return;

			if (icon in icons) return createElement(icons[icon as never]);
			if (`Si${icon}` in SimpleIcons)
				// biome-ignore lint/performance/noDynamicNamespaceImportAccess: I don't care about bundle size
				return createElement(SimpleIcons[`Si${icon}` as never]);
			if (icon === "New") return <NewBadge className="order-1" />;
			if (icon === "Updated") return <UpdatedBadge className="order-1" />;

			throw new Error(`${icon} is not a valid icon`);
		},
	},
);

export const blog = loader(
	loaderSource<(typeof blogPosts)["entries"][number], MetaData>(
		blogPosts.toFumadocsSource(),
	),
	{
		baseUrl: "/blog",
	},
);

export { isPublishedBlogPage } from "./blog-published";

/**
 * Blog pages for listing/RSS/sitemap.
 * Drafts are included on local `next dev` and Vercel preview / branch
 * deploys via `isPublishedBlogPage`; production listing, RSS, and
 * sitemap always omit them.
 */
export function getBlogPages() {
	return blog.getPages().filter((page) => isPublishedBlogPage(page));
}
