import type { Ref } from "react";

/**
 * Merge several React refs into one callback ref.
 *
 * @param refs Refs to assign when the node mounts or unmounts
 * @returns A callback ref that writes the node to every provided ref
 */
export function mergeRefs<T>(
	...refs: Array<Ref<T> | undefined>
): (value: T | null) => void {
	return (value) => {
		for (const ref of refs) {
			if (!ref) continue;
			if (typeof ref === "function") {
				ref(value);
			} else {
				ref.current = value;
			}
		}
	};
}
