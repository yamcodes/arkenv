"use client";

import { useFetchSearch } from "fumadocs-core/search/client/fetch";
import { useStaticSearch } from "fumadocs-core/search/client/orama-static";
import {
	SearchDialog,
	SearchDialogClose,
	SearchDialogContent,
	SearchDialogHeader,
	SearchDialogIcon,
	SearchDialogInput,
	SearchDialogList,
	SearchDialogOverlay,
} from "fumadocs-ui/components/dialog/search";
import { useI18n } from "fumadocs-ui/contexts/i18n";
import type { SharedProps } from "fumadocs-ui/contexts/search";

type Props = SharedProps & {
	api?: string;
	delayMs?: number;
	type?: "fetch" | "static";
};

/**
 * Fumadocs fetch search dialog — overlays Site Nav on mobile (same inset /
 * gutter / bar height; see theme.css).
 *
 * Radius is `--radius-control` on `.arkenv-search-dialog` in theme.css so
 * the overlay matches the navbar search trigger, not a pill.
 * Fumadocs `overflow-hidden` clips the list to that same radius.
 */
export default function ArkenvSearchDialog({
	api,
	delayMs,
	type = "fetch",
	...props
}: Props) {
	const { locale } = useI18n();
	const fetchSearch = useFetchSearch({ api, locale, delayMs });
	const staticSearch = useStaticSearch({ from: api, locale, delayMs });
	const { search, onSearchChange, isLoading, data, error } =
		type === "static" ? staticSearch : fetchSearch;

	return (
		<SearchDialog
			search={search}
			onSearchChange={onSearchChange}
			isLoading={isLoading}
			data={data}
			error={error}
			{...props}
		>
			<SearchDialogOverlay />
			<SearchDialogContent className="arkenv-search-dialog">
				<SearchDialogHeader className="arkenv-search-dialog__bar">
					<SearchDialogIcon />
					<SearchDialogInput />
					<SearchDialogClose />
				</SearchDialogHeader>
				<SearchDialogList items={data?.items ?? null} />
			</SearchDialogContent>
		</SearchDialog>
	);
}
