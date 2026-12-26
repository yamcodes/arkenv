import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AnnouncementBadge } from "./announcement-badge";

describe("AnnouncementBadge", () => {
	it("renders internal links without target or rel and uses the internal arrow", () => {
		const { container } = render(
			<AnnouncementBadge href="/docs/arkenv">Read docs</AnnouncementBadge>,
		);

		const link = screen.getByRole("link", { name: "Read docs" });
		expect(link).toHaveAttribute("href", "/docs/arkenv");
		expect(link).not.toHaveAttribute("target");
		expect(link).not.toHaveAttribute("rel");
		expect(container.querySelector(".lucide-arrow-right")).toBeInTheDocument();
		expect(
			container.querySelector(".lucide-arrow-up-right"),
		).not.toBeInTheDocument();
	});

	it("renders external links with target=_blank, rel, and the external arrow", () => {
		const { container } = render(
			<AnnouncementBadge href="https://example.com">
				Visit example
			</AnnouncementBadge>,
		);

		const link = screen.getByRole("link", { name: "Visit example" });
		expect(link).toHaveAttribute("href", "https://example.com");
		expect(link).toHaveAttribute("target", "_blank");
		expect(link).toHaveAttribute("rel", "noopener noreferrer");
		expect(
			container.querySelector(".lucide-arrow-up-right"),
		).toBeInTheDocument();
		expect(
			container.querySelector(".lucide-arrow-right"),
		).not.toBeInTheDocument();
	});

	it("supports forcing external behavior for arkenv.js.org on the v0 archive", () => {
		const { container } = render(
			<AnnouncementBadge href="https://arkenv.js.org" new external>
				ArkEnv v1 is here!
			</AnnouncementBadge>,
		);

		const link = screen.getByRole("link", { name: /ArkEnv v1 is here!/ });
		expect(link).toHaveAttribute("href", "https://arkenv.js.org");
		expect(link).toHaveAttribute("target", "_blank");
		expect(link).toHaveAttribute("rel", "noopener noreferrer");
		expect(
			container.querySelector(".lucide-arrow-up-right"),
		).toBeInTheDocument();
		expect(
			container.querySelector(".lucide-arrow-right"),
		).not.toBeInTheDocument();
	});

	it("supports explicitly disabling external behavior with external={false}", () => {
		const { container } = render(
			<AnnouncementBadge href="https://example.com" external={false}>
				Same tab
			</AnnouncementBadge>,
		);

		const link = screen.getByRole("link", { name: "Same tab" });
		expect(link).toHaveAttribute("href", "https://example.com");
		expect(link).not.toHaveAttribute("target");
		expect(link).not.toHaveAttribute("rel");
		expect(container.querySelector(".lucide-arrow-right")).toBeInTheDocument();
		expect(
			container.querySelector(".lucide-arrow-up-right"),
		).not.toBeInTheDocument();
	});
});
