/**
 * Wait until just-published package versions resolve on npm.
 *
 * Examples pin the version published under each package's dist-tag. After a Changesets publish, the registry can lag
 * for a short time, so the post-publish example sync must wait until
 * those versions are visible before rewriting pins and lockfiles.
 *
 * Usage:
 *   node scripts/wait-for-published-packages.js --packages '[{"name":"pkg","version":"1.0.0-rc.2"}]'
 */

import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { runNpm } from "./npm-invocation.js";
import { prereleaseChannel } from "./sync-lib/transform.js";

/** Default time to keep polling npm after a publish. */
export const DEFAULT_WAIT_TIMEOUT_MS = 10 * 60 * 1000;

/** Default interval between npm lookups while waiting. */
export const DEFAULT_WAIT_INTERVAL_MS = 5_000;

/**
 * Parse the `published-packages` output of changesets/action.
 *
 * @param {string} raw
 * @returns {{ name: string; version: string }[]}
 */
export function parsePublishedPackages(raw) {
	const trimmed = String(raw ?? "").trim();
	if (!trimmed || trimmed === "[]") return [];
	const parsed = JSON.parse(trimmed);
	if (!Array.isArray(parsed)) {
		throw new Error(
			`published packages must be a JSON array, got ${typeof parsed}`,
		);
	}
	/** @type {{ name: string; version: string }[]} */
	const packages = [];
	for (const entry of parsed) {
		if (
			!entry ||
			typeof entry !== "object" ||
			typeof entry.name !== "string" ||
			typeof entry.version !== "string" ||
			!entry.name ||
			!entry.version
		) {
			throw new Error(
				`invalid published package entry: ${JSON.stringify(entry)}`,
			);
		}
		packages.push({ name: entry.name, version: entry.version });
	}
	return packages;
}

/**
 * Sleep for the given duration.
 *
 * @param ms Milliseconds to wait
 * @returns Promise that resolves after the delay
 */
function defaultSleep(ms) {
	return new Promise((resolveSleep) => {
		setTimeout(resolveSleep, ms);
	});
}

/**
 * Look up whether a published package is visible on npm yet.
 *
 * Waits until the dist-tag (`latest`, or the prerelease channel) equals the
 * just-published version, because that is the value `sync-examples` resolves.
 *
 * @param pkg Published package name and version
 * @param execNpm npm runner that returns trimmed stdout
 * @returns Readiness snapshot with expected vs actual values
 */
export function inspectPublishedPackage(pkg, execNpm) {
	const tag = prereleaseChannel(pkg.version) ?? "latest";
	try {
		const actual = execNpm(["view", pkg.name, "version", `--tag=${tag}`]);
		return {
			ready: actual === pkg.version,
			actual: actual || null,
			expected: pkg.version,
			tag,
		};
	} catch {
		return {
			ready: false,
			actual: null,
			expected: pkg.version,
			tag,
		};
	}
}

/**
 * Format a pending package for timeout errors.
 *
 * @param pkg Published package name and version
 * @param snapshot Last readiness snapshot
 * @returns Human-readable expected-vs-actual line
 */
export function formatPendingPackage(pkg, snapshot) {
	const got = snapshot.actual ?? "(not found)";
	return `${pkg.name}@${snapshot.tag}: expected ${snapshot.expected}, got ${got}`;
}

/**
 * Poll npm until every published package is resolvable.
 *
 * @param {{
 *   packagesJson?: string;
 *   execNpm?: (args: string[]) => string;
 *   sleep?: (ms: number) => Promise<void>;
 *   now?: () => number;
 *   timeoutMs?: number;
 *   intervalMs?: number;
 *   log?: (message: string) => void;
 * }} [options]
 * @returns Result with status `ok` or `skipped`
 * @throws When the timeout elapses before every package is visible
 */
export async function waitForPublishedPackages(options = {}) {
	const packages = parsePublishedPackages(options.packagesJson ?? "[]");
	const log = options.log ?? console.log;
	if (packages.length === 0) {
		log("No packages published; nothing to wait for");
		return { status: "skipped", packages: [] };
	}

	const execNpm = options.execNpm ?? ((args) => runNpm(args));
	const sleep = options.sleep ?? defaultSleep;
	const now = options.now ?? Date.now;
	const timeoutMs = options.timeoutMs ?? DEFAULT_WAIT_TIMEOUT_MS;
	const intervalMs = options.intervalMs ?? DEFAULT_WAIT_INTERVAL_MS;
	const started = now();

	/** @type {Map<string, ReturnType<typeof inspectPublishedPackage>>} */
	const pending = new Map();

	while (true) {
		pending.clear();
		for (const pkg of packages) {
			const snapshot = inspectPublishedPackage(pkg, execNpm);
			if (!snapshot.ready) {
				pending.set(`${pkg.name}@${pkg.version}`, snapshot);
			}
		}

		if (pending.size === 0) {
			log(
				`Published packages are resolvable on npm: ${packages
					.map((pkg) => `${pkg.name}@${pkg.version}`)
					.join(", ")}`,
			);
			return { status: "ok", packages };
		}

		if (now() - started >= timeoutMs) {
			const details = packages
				.filter((pkg) => pending.has(`${pkg.name}@${pkg.version}`))
				.map((pkg) =>
					formatPendingPackage(pkg, pending.get(`${pkg.name}@${pkg.version}`)),
				)
				.join("; ");
			throw new Error(
				`Timed out waiting for published packages on npm (${details})`,
			);
		}

		log(
			`Waiting for npm to publish: ${packages
				.filter((pkg) => pending.has(`${pkg.name}@${pkg.version}`))
				.map((pkg) =>
					formatPendingPackage(pkg, pending.get(`${pkg.name}@${pkg.version}`)),
				)
				.join("; ")}`,
		);
		await sleep(intervalMs);
	}
}

/**
 * Parse CLI arguments for the wait script.
 *
 * @param argv Argument list without the node/script prefix
 * @returns Parsed `--packages` JSON and help flag
 * @throws When `--packages` is missing or an unknown flag is passed
 */
export function parseArgs(argv) {
	/** @type {{ packagesJson?: string; help: boolean }} */
	const result = { help: false };
	for (let i = 0; i < argv.length; i++) {
		const arg = argv[i];
		if (arg === "--") continue;
		if (arg === "--packages") {
			result.packagesJson = argv[++i] ?? "";
		} else if (arg === "--help" || arg === "-h") {
			result.help = true;
		} else {
			throw new Error(`Unknown argument: ${arg}`);
		}
	}
	if (result.packagesJson == null && !result.help) {
		throw new Error("Pass --packages <json>");
	}
	return result;
}

function printHelp() {
	console.log(`Usage:
  node scripts/wait-for-published-packages.js --packages '[{"name":"arkenv","version":"1.0.0-rc.2"}]'

Polls npm until each package's dist-tag (latest, or the prerelease
channel) points at the published version.
Exits 0 immediately when the published list is empty.`);
}

async function main() {
	const args = parseArgs(process.argv.slice(2));
	if (args.help) {
		printHelp();
		process.exit(0);
	}
	await waitForPublishedPackages({ packagesJson: args.packagesJson });
}

const isDirectRun =
	Boolean(process.argv[1]) &&
	import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (isDirectRun) {
	main().catch((error) => {
		console.error(error instanceof Error ? error.message : error);
		process.exit(1);
	});
}
