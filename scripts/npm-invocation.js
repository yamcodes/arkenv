/**
 * Shim-proof npm invocation for this repo.
 *
 * `nub pm shim` puts an `npm` stub early on PATH. In this repo
 * (`packageManager: nub@…`) that stub refuses to run npm so a competing
 * lockfile is not written. CI jobs install those shims, so bare
 * `execFileSync("npm", …)` fails with "refusing to run npm" even for
 * read-only commands such as `npm view` and `npm dist-tag`.
 */

import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

/**
 * Resolve an npm invocation that bypasses Nub PATH shims.
 *
 * Prefer `node <npm-cli.js>` from the same Node install as
 * `process.execPath` — absolute, shim-proof. Fall back to `npm` next to
 * that Node, then the first non-shim `npm` on PATH.
 *
 * @param {{
 *   execPath?: string;
 *   existsSync?: typeof existsSync;
 *   platform?: NodeJS.Platform;
 *   env?: NodeJS.ProcessEnv;
 * }} [opts]
 * @returns {{ command: string; argsPrefix: string[] }}
 */
export function resolveSystemNpmInvocation(opts = {}) {
	const execPath = opts.execPath ?? process.execPath;
	const exists = opts.existsSync ?? existsSync;
	const platform = opts.platform ?? process.platform;
	const env = opts.env ?? process.env;
	const pathApi = platform === "win32" ? path.win32 : path.posix;
	const nodeDir = pathApi.dirname(execPath);
	const npmCliCandidates =
		platform === "win32"
			? [
					pathApi.join(nodeDir, "node_modules", "npm", "bin", "npm-cli.js"),
					pathApi.join(
						nodeDir,
						"..",
						"lib",
						"node_modules",
						"npm",
						"bin",
						"npm-cli.js",
					),
				]
			: [
					pathApi.join(
						nodeDir,
						"..",
						"lib",
						"node_modules",
						"npm",
						"bin",
						"npm-cli.js",
					),
				];
	for (const npmCli of npmCliCandidates) {
		if (exists(npmCli)) {
			return { command: execPath, argsPrefix: [npmCli] };
		}
	}
	const npmBinName = platform === "win32" ? "npm.cmd" : "npm";
	const npmBin = pathApi.join(nodeDir, npmBinName);
	if (exists(npmBin)) {
		return { command: npmBin, argsPrefix: [] };
	}
	const pathEnv = env.PATH || env.Path || "";
	const pathDelimiter = pathApi.delimiter;
	for (const entry of pathEnv.split(pathDelimiter)) {
		if (!entry) continue;
		// Nub install dirs look like `…/nub/shims` (setup-nub PATH prepend).
		if (/(^|[/\\])nub[/\\]shims([/\\]|$)/i.test(entry)) continue;
		const candidate = pathApi.join(entry, npmBinName);
		if (exists(candidate)) {
			return { command: candidate, argsPrefix: [] };
		}
	}
	// Last resort: PATH lookup (may still hit a Nub shim).
	return { command: "npm", argsPrefix: [] };
}

/**
 * Run `npm` with captured stdout (CI / read commands) or inherited
 * stdio (local writes that may need an interactive OTP prompt).
 * Uses {@link resolveSystemNpmInvocation} so Nub PATH shims cannot
 * intercept (see that helper). `execFileSync` returns `null` when
 * stdio is fully inherited — never `.trim()` that return value.
 *
 * @param {string[]} args
 * @param {{
 *   inherit?: boolean;
 *   npmInvocation?: { command: string; argsPrefix: string[] };
 * }} [opts]
 * @param {typeof execFileSync} [exec]
 * @returns {string}
 */
export function runNpm(args, opts = {}, exec = execFileSync) {
	const { command, argsPrefix } =
		opts.npmInvocation ?? resolveSystemNpmInvocation();
	const fullArgs = [...argsPrefix, ...args];
	if (opts.inherit) {
		exec(command, fullArgs, { stdio: "inherit" });
		return "";
	}
	const out = exec(command, fullArgs, {
		encoding: "utf8",
		stdio: ["ignore", "pipe", "pipe"],
	});
	return String(out ?? "").trim();
}
