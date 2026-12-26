/**
 * Shared boot-gate result state.
 *
 * Kept free of `@arkenv/core` / `@arkenv/standard` imports so client entries can
 * read coerced values without pulling the validator into the browser bundle.
 */

const GATE_STATE_KEY = Symbol.for("arkenv.nuxt.bootGate.v1");

type GateState = {
	result: Record<string, unknown> | null;
	done: boolean;
};

/**
 * Read the process-global gate state.
 *
 * Vite inlines this package into the page bundle and Nitro inlines it into the
 * server bundle, so module-level state would only reach one of the two copies.
 *
 * @returns The shared gate state
 */
function getGateState(): GateState {
	const g = globalThis as { [GATE_STATE_KEY]?: GateState };
	g[GATE_STATE_KEY] ??= { result: null, done: false };
	return g[GATE_STATE_KEY];
}

/**
 * Store the flattened coerced values from a successful boot-gate run.
 *
 * @param values Coerced env values
 */
export function setBootGateResult(values: Record<string, unknown>): void {
	Object.assign(getGateState(), { result: values, done: true });
}

/**
 * Return coerced values produced by the last successful boot gate run.
 *
 * @returns Flattened coerced env values, or `null` if the gate has not run
 */
export function getBootGateResult(): Record<string, unknown> | null {
	return getGateState().result;
}

/**
 * Report whether the boot gate has completed.
 *
 * @returns `true` when the gate has already run successfully
 */
export function isBootGateDone(): boolean {
	return getGateState().done;
}

/**
 * Reset boot-gate result state (tests only).
 */
export function resetBootGateResultForTests(): void {
	Object.assign(getGateState(), { result: null, done: false });
}
