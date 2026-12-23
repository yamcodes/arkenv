"use client";

import type { ComponentProps } from "react";
import { SiteNavHome } from "~/components/site-nav";
import { RELEASE_TAG } from "~/lib/config/release";

/**
 * Home layout header for the 404 page.
 *
 * This slot is a Client Component because `HomeLayout` is a client layout.
 */
export function NotFoundHeader(_props: ComponentProps<"header">) {
	return <SiteNavHome releaseTag={RELEASE_TAG} />;
}
