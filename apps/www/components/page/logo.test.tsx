import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Logo, LogoLink } from "./logo";

describe("Logo", () => {
	afterEach(() => {
		cleanup();
	});

	it("renders the ArkEnv text", () => {
		render(<Logo />);

		const logoText = screen.getByText("ArkEnv");
		expect(logoText).toBeInTheDocument();
	});

	it("hides the wordmark when wordmark is false", () => {
		render(<Logo wordmark={false} />);

		expect(screen.queryByText("ArkEnv")).not.toBeInTheDocument();
	});

	it("accepts custom className", () => {
		render(<Logo className="custom-class" />);

		const container = screen.getByText("ArkEnv").closest(".logo");
		expect(container).toHaveClass("custom-class");
	});
});

describe("LogoLink", () => {
	afterEach(() => {
		cleanup();
	});

	it("wraps the brand mark in a home link", () => {
		render(<LogoLink />);

		const link = screen.getByRole("link", { name: "ArkEnv home" });
		expect(link).toHaveAttribute("href", "/");
		expect(link).toHaveClass("logo-link");
		expect(screen.getByText("ArkEnv")).toBeInTheDocument();
	});
});
