import * as matchers from "@testing-library/jest-dom/matchers";
import { cleanup } from "@testing-library/react";
import { afterEach, expect, vi } from "vitest";

expect.extend(matchers);

// Configure ArkEnv to recognize Node/Vitest test environment as server
(globalThis as any).__arkenv_force_server__ = true;

// Mock ResizeObserver (Radix / layout observers)
class ResizeObserverMock {
	observe() {
		// Mock implementation
	}
	unobserve() {
		// Mock implementation
	}
	disconnect() {
		// Mock implementation
	}
}

global.ResizeObserver = ResizeObserverMock as typeof ResizeObserver;
globalThis.ResizeObserver = ResizeObserverMock as typeof ResizeObserver;

// Mock matchMedia (theme / reduced-motion)
Object.defineProperty(window, "matchMedia", {
	writable: true,
	value: vi.fn((query: string) => ({
		matches: false,
		media: query,
		onchange: null,
		addListener: vi.fn(), // deprecated
		removeListener: vi.fn(), // deprecated
		addEventListener: vi.fn(),
		removeEventListener: vi.fn(),
		dispatchEvent: vi.fn(),
	})),
});

Object.defineProperty(globalThis, "matchMedia", {
	writable: true,
	value: window.matchMedia,
});

// Polyfill for Pointer Events API (required by Radix UI components)
// JSDOM doesn't implement hasPointerCapture and releasePointerCapture
if (!Element.prototype.hasPointerCapture) {
	Element.prototype.hasPointerCapture = () => false;
}

if (!Element.prototype.releasePointerCapture) {
	Element.prototype.releasePointerCapture = () => {
		// Mock implementation
	};
}

// Shiki 4.6 loads gzip-compressed Oniguruma WASM through Blob.stream() and
// Response.bytes(). jsdom implements neither, so docs Twoslash tests fail
// unless the missing methods are filled in.
if (typeof Blob.prototype.stream !== "function") {
	Blob.prototype.stream = function stream(this: Blob) {
		return new ReadableStream<Uint8Array>({
			type: "bytes",
			start: async (controller) => {
				controller.enqueue(new Uint8Array(await this.arrayBuffer()));
				controller.close();
			},
		});
	};
}

if (typeof Response.prototype.bytes !== "function") {
	Response.prototype.bytes = async function bytes(this: Response) {
		return new Uint8Array(await this.arrayBuffer());
	};
}

afterEach(() => {
	cleanup();
});
