import { type EnvReadSource, PUBLIC_PREFIXES } from "@repo/audit";
import { FRAMEWORK_CLIENT_PREFIXES } from "@/features/scaffold/frameworks/client-prefixes";

const CLIENT_PREFIXES: string[] = [
	...PUBLIC_PREFIXES,
	FRAMEWORK_CLIENT_PREFIXES.rsbuild,
];

/**
 * Names that are secret in every project.
 *
 * `TOKEN` and `API_KEY` aren't here, because some services, such as Firebase
 * and Mapbox, hand out keys that are meant for the browser.
 */
const SECRET_NAME =
	/(?:^|_)(?:SECRET|SECRET_KEY|PASSWORD|PRIVATE_KEY|CREDENTIALS?|DATABASE_URL|REDIS_URL)$/;

/** Variables that the operating system, Node.js, a tool, or Next.js sets. */
const RUNTIME_VARIABLES = new Set([
	"CI",
	"HOME",
	"NEXT_PHASE",
	"NEXT_RUNTIME",
	"NODE_ENV",
	"NODE_OPTIONS",
	"PATH",
	"PWD",
	"VITEST",
]);

/** Variables that Vite sets on `import.meta.env`. */
const VITE_VARIABLES = new Set(["BASE_URL", "DEV", "MODE", "PROD", "SSR"]);

/**
 * Tell whether a variable's prefix makes it available in client code.
 */
export function hasClientPrefix(key: string): boolean {
	return CLIENT_PREFIXES.some((prefix) => key.startsWith(prefix));
}

/**
 * Tell whether a variable has a public prefix although it's surely a secret.
 */
export function isNeverPublic(key: string): boolean {
	return hasClientPrefix(key) && SECRET_NAME.test(key);
}

/**
 * Tell whether a variable gets its value from a tool instead of from the
 * project, so it doesn't have to be in the schema.
 */
export function isSetByRuntime(key: string, via?: EnvReadSource): boolean {
	return (
		RUNTIME_VARIABLES.has(key) ||
		key.startsWith("npm_") ||
		(via === "import.meta.env" && VITE_VARIABLES.has(key))
	);
}
