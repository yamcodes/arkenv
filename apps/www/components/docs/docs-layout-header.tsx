"use client";

import type { ComponentProps } from "react";
import { DocsSidebarSync } from "~/components/docs/sidebar-trigger";

/**
 * Replace the Fumadocs docs header with a spacer under the full-bleed Site Nav.
 *
 * This slot is a Client Component because `DocsLayout` forwards it into a
 * client layout. Functions defined in Server Components cannot cross that boundary.
 */
export function DocsLayoutHeader(_props: ComponentProps<"header">) {
	return (
		<div
			className="pointer-events-none [grid-area:header]"
			style={{ height: "var(--fd-nav-height)" }}
			aria-hidden="true"
		/>
	);
}

/**
 * Docs header spacer that also registers drawer state for the Site Nav trigger.
 */
export function DocsLayoutHeaderWithSidebar(_props: ComponentProps<"header">) {
	return (
		<>
			<div
				className="pointer-events-none [grid-area:header]"
				style={{ height: "var(--fd-nav-height)" }}
				aria-hidden="true"
			/>
			{/* Registers drawer state for the Site Nav trigger (outside this grid). */}
			<DocsSidebarSync />
		</>
	);
}
