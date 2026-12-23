import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";
import { mergeRefs } from "./merge-refs";

describe("mergeRefs", () => {
	it("writes the node to object refs and callback refs", () => {
		const objectRef = createRef<{ id: string }>();
		const callbackRef = vi.fn();
		const node = { id: "code-block" };

		mergeRefs(objectRef, callbackRef, undefined)(node);

		expect(objectRef.current).toBe(node);
		expect(callbackRef).toHaveBeenCalledWith(node);
	});

	it("clears every ref when the node unmounts", () => {
		const objectRef = createRef<{ id: string }>();
		const callbackRef = vi.fn();
		const node = { id: "code-block" };
		const merged = mergeRefs(objectRef, callbackRef);

		merged(node);
		merged(null);

		expect(objectRef.current).toBeNull();
		expect(callbackRef).toHaveBeenLastCalledWith(null);
	});
});
