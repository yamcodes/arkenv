/** What a check can use besides the value itself. */
export type CheckContext<Env> = {
	/** The whole validated env, for checks that need more than one variable. */
	env: Env;
	/** Aborts when the time limit passes. Hand it to `fetch`. */
	signal: AbortSignal;
};

/**
 * Throw, or return a `Response`. A 2xx response or no return value means it works.
 */
export type Check<Value, Env> = (
	value: Value,
	context: CheckContext<Env>,
) => unknown | Promise<unknown>;

/** One optional check per variable. Unknown names are a type error. */
export type Checks<Env> = {
	[Key in keyof Env]?: Check<NonNullable<Env[Key]>, Env>;
};

export type Outcome = {
	key: string;
	status: "works" | "failed" | "unknown" | "skipped";
	detail: string;
	ms: number;
};

/** Type `checks` against `env`. Does nothing at runtime. */
export const defineChecks = <Env>(checks: Checks<Env>): Checks<Env> => checks;

/** Codes that mean "couldn't reach it", which says nothing about the value. */
const UNREACHABLE = new Set([
	"ECONNREFUSED",
	"ECONNRESET",
	"ENOTFOUND",
	"EAI_AGAIN",
	"ETIMEDOUT",
	"UND_ERR_CONNECT_TIMEOUT",
]);

/** Remove every env value, and the password inside a URL, from a message. */
export function redact(message: string, env: Record<string, unknown>): string {
	const secrets = new Set<string>();
	for (const value of Object.values(env)) {
		if (typeof value !== "string" || value.length < 6) continue;
		secrets.add(value);
		try {
			const { password } = new URL(value);
			if (password) {
				secrets.add(password);
				secrets.add(decodeURIComponent(password));
			}
		} catch {}
	}
	return [...secrets]
		.sort((a, b) => b.length - a.length)
		.reduce((text, secret) => text.replaceAll(secret, "[hidden]"), message);
}

function fromResponse(response: Response): Pick<Outcome, "status" | "detail"> {
	const detail = `HTTP ${response.status}`;
	if (response.ok) return { status: "works", detail };
	// A rate limit or an outage says nothing about the key
	if (response.status === 429 || response.status >= 500) {
		return { status: "unknown", detail };
	}
	return { status: "failed", detail };
}

function fromError(error: unknown): Pick<Outcome, "status" | "detail"> {
	const { name, message, code, cause } = error as Error & { code?: string };
	const realCode = code ?? (cause as { code?: string } | undefined)?.code;
	if (name === "TimeoutError")
		return { status: "unknown", detail: "timed out" };
	return {
		status: realCode && UNREACHABLE.has(realCode) ? "unknown" : "failed",
		detail: message || realCode || String(error),
	};
}

/** Run all checks at once, each with its own time limit. */
export async function runChecks<Env extends object>(
	checks: Checks<Env>,
	env: Env,
	{ timeout = 5000 } = {},
): Promise<Outcome[]> {
	return Promise.all(
		Object.entries(checks).map(async ([key, check]): Promise<Outcome> => {
			const value = env[key as keyof Env];
			if (value === undefined) {
				return { key, status: "skipped", detail: "not set", ms: 0 };
			}
			const start = performance.now();
			const signal = AbortSignal.timeout(timeout);
			let outcome: Pick<Outcome, "status" | "detail">;
			try {
				const result = await Promise.race([
					(check as Check<unknown, Env>)(value, { env, signal }),
					new Promise((_, reject) =>
						signal.addEventListener("abort", () => reject(signal.reason)),
					),
				]);
				outcome =
					result instanceof Response
						? fromResponse(result)
						: { status: "works", detail: "" };
			} catch (error) {
				outcome = fromError(error);
			}
			return {
				key,
				status: outcome.status,
				detail: redact(outcome.detail, env as Record<string, unknown>),
				ms: Math.round(performance.now() - start),
			};
		}),
	);
}
