import { TypeTable } from "@arkenv/fumadocs-ui/components";
import { arkenvComponents } from "@arkenv/fumadocs-ui/mdx";
import * as twoslashComponents from "fumadocs-twoslash/ui";
import {
	createFileSystemGeneratorCache,
	createGenerator,
} from "fumadocs-typescript";
import {
	type AutoTypeTableProps,
	AutoTypeTable as FumaAutoTypeTable,
} from "fumadocs-typescript/ui";
import {
	Callout,
	CalloutContainer,
	CalloutDescription,
	CalloutTitle,
} from "fumadocs-ui/components/callout";
import { Card, Cards } from "fumadocs-ui/components/card";
import { File, Files, Folder } from "fumadocs-ui/components/files";
import type { MDXComponents } from "mdx/types";
import Image from "next/image";
import { type ComponentProps, createElement, isValidElement } from "react";
import { ExampleCards } from "~/components/docs/example-cards";
import { Button } from "~/components/ui/button";
import { cn } from "~/lib/cn";
import { highlighter } from "~/lib/highlighter";

const generator = createGenerator({
	cache: createFileSystemGeneratorCache(".next/fumadocs-typescript"),
});

type TypeTableProps = ComponentProps<typeof TypeTable>;

/**
 * fumadocs-typescript hardcodes stock `fumadocs-ui` TypeTable, which ignores
 * `expandAll`. Re-render generated tables through `@arkenv/fumadocs-ui`.
 */
async function AutoTypeTable(
	props: Omit<AutoTypeTableProps, "generator"> & { expandAll?: boolean },
) {
	const pending = await FumaAutoTypeTable({ ...props, generator, highlighter });
	const tables = await Promise.all(pending);
	return tables.map((node, index) => {
		if (!isValidElement(node)) return node;
		return createElement(TypeTable, {
			...(node.props as TypeTableProps),
			key: node.key ?? index,
		});
	});
}

export function getMDXComponents(components: MDXComponents): MDXComponents {
	// `@arkenv/fumadocs-ui` already wraps tables with a focusable
	// `fd-scroll-container` (axe scrollable-region-focusable). Keep that and
	// only add docs-site column/code cell styling on the inner table.
	const Table = arkenvComponents.table ?? "table";
	return {
		...arkenvComponents,
		...twoslashComponents,
		Button,
		Callout,
		CalloutContainer,
		CalloutDescription,
		CalloutTitle,
		Card,
		AutoTypeTable,
		TypeTable,
		Cards,
		ExampleCards,
		Files,
		Folder,
		File,
		...components,
		table: (props) => (
			<Table
				{...props}
				className={cn(
					"[&_td_code]:whitespace-nowrap [&_td:first-child]:w-max",
					props.className,
				)}
			/>
		),
		// Authors: use absolute public paths (`/assets/...`) and explicit
		// width/height. Relative `./` srcs throw in next/image; missing
		// dimensions fall back to 1200×630 and can distort non-16:9 images.
		img: (props) => {
			const { src, alt, width, height, ...rest } = props;
			if (!src || typeof src !== "string") {
				return <img alt={alt ?? ""} {...props} />;
			}
			if (src.startsWith("http") || src.startsWith("data:")) {
				return <img src={src} alt={alt ?? ""} {...rest} />;
			}
			return (
				<Image
					src={src}
					alt={alt ?? ""}
					width={typeof width === "number" ? width : Number(width) || 1200}
					height={typeof height === "number" ? height : Number(height) || 630}
					sizes="(max-width: 768px) 100vw, 768px"
					className={
						typeof rest.className === "string" ? rest.className : undefined
					}
				/>
			);
		},
	};
}
