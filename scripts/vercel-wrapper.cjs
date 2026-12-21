const { spawn } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

/**
 * Whether this invocation is a `vercel build` (not pull/deploy/alias).
 *
 * @param {string[]} argv CLI args after the binary
 * @returns {boolean}
 */
function isBuildCommand(argv) {
	return argv[0] === "build";
}

/**
 * Spawn a test override binary. Windows cannot execute extensionless
 * shebang files, so JS entries run through `process.execPath`.
 *
 * @param {string} bin Override path from `VERCEL_WRAPPER_BIN`
 * @param {string[]} args CLI args after the binary
 * @param {import("node:child_process").SpawnOptions} options Spawn options
 * @returns {import("node:child_process").ChildProcess}
 */
function spawnOverride(bin, args, options) {
	const ext = path.extname(bin).toLowerCase();
	if (ext === ".js" || ext === ".cjs" || ext === ".mjs") {
		return spawn(process.execPath, [bin, ...args], options);
	}
	try {
		const head = fs.readFileSync(bin, "utf8").slice(0, 64);
		if (head.startsWith("#!")) {
			return spawn(process.execPath, [bin, ...args], options);
		}
	} catch {
		// Fall through to a direct spawn of a real executable.
	}
	return spawn(bin, args, options);
}

/**
 * Strip ENABLE_EXPERIMENTAL_COREPACK from pulled Vercel env files so a future
 * dotenv override cannot re-enable Corepack for Nub identity builds.
 *
 * @param {string} cwd Directory that may contain `.vercel/.env.*.local`
 */
function stripCorepackFromPulledEnv(cwd) {
	const vercelDir = path.join(cwd, ".vercel");
	let entries;
	try {
		entries = fs.readdirSync(vercelDir);
	} catch {
		return;
	}
	for (const name of entries) {
		if (!name.startsWith(".env.") || !name.endsWith(".local")) continue;
		const filePath = path.join(vercelDir, name);
		let contents;
		try {
			contents = fs.readFileSync(filePath, "utf8");
		} catch {
			continue;
		}
		let removed = false;
		const next = contents
			.split(/\r?\n/)
			.filter((line) => {
				const trimmed = line.trim();
				if (trimmed.startsWith("ENABLE_EXPERIMENTAL_COREPACK=")) {
					removed = true;
					return false;
				}
				return true;
			})
			.join("\n");
		// Only rewrite when a Corepack line was removed — avoid churn from
		// trailing-newline differences alone.
		if (removed) {
			try {
				fs.writeFileSync(filePath, next);
			} catch {
				// Env override below still wins; file strip is belt-and-braces.
			}
		}
	}
}

/**
 * Build the child process env for the Vercel CLI.
 *
 * With root `packageManager: "nub@…"`, Corepack rejects `nub` and Vercel does
 * not recognize `nub.lock`. Actions already run `nub install`, so for `build`
 * we disable Corepack and mark install complete so the CLI skips its own
 * install (which would fall back to npm and break `workspace:*`).
 *
 * `VERCEL_INSTALL_COMPLETED` is an internal CLI signal; if a future vercel pin
 * stops honoring it, set the Vercel project Install Command to empty or
 * `nub install` via the dashboard/API.
 *
 * @param {NodeJS.ProcessEnv} baseEnv Parent env (usually `process.env`)
 * @param {string[]} argv CLI args after the binary
 * @param {{ cwd?: string }} [options]
 * @returns {NodeJS.ProcessEnv}
 */
function buildChildEnv(baseEnv, argv, options = {}) {
	const env = { ...baseEnv };
	if (!isBuildCommand(argv)) {
		return env;
	}

	const cwd = options.cwd ?? process.cwd();
	stripCorepackFromPulledEnv(cwd);

	delete env.VERCEL_INSTALL_COMPLETED_PATH;
	env.ENABLE_EXPERIMENTAL_COREPACK = "0";
	env.VERCEL_INSTALL_COMPLETED = "1";
	return env;
}

module.exports = {
	buildChildEnv,
	isBuildCommand,
	stripCorepackFromPulledEnv,
};

if (require.main === module) {
	const args = process.argv.slice(2);
	if (args.length === 0) {
		console.error("No arguments provided to vercel-wrapper.cjs");
		process.exit(1);
	}

	// Tests set VERCEL_WRAPPER_BIN to a fake CLI. Deploy workflows leave it unset
	// and pin vercel via nubx so they need no global install / GITHUB_PATH dance.
	const overrideBin = process.env.VERCEL_WRAPPER_BIN;
	const childEnv = buildChildEnv(process.env, args);
	const spawnOpts = {
		stdio: ["inherit", "inherit", "pipe"],
		env: childEnv,
	};
	const child = overrideBin
		? spawnOverride(overrideBin, args, spawnOpts)
		: spawn(
				"nubx",
				["-y", "-p", "vercel@59.16.0", "vercel", ...args],
				spawnOpts,
			);

	let stderr = "";
	let spawnFailed = false;

	child.stderr.on("data", (data) => {
		const str = data.toString();
		stderr += str;
		process.stderr.write(data);
	});

	child.on("error", (error) => {
		spawnFailed = true;
		console.error(error);
		process.exitCode = 1;
	});

	child.on("close", (code) => {
		if (spawnFailed) return;
		if (code !== 0) {
			const rateLimitKeywords = [
				"reached its daily deployment limit",
				"RATE_LIMIT_EXCEEDED",
				"Too many requests",
				"Deployment limit reached",
			];

			const isRateLimit = rateLimitKeywords.some((keyword) =>
				stderr.includes(keyword),
			);

			const title = isRateLimit
				? "Vercel Rate Limit Exceeded"
				: "Vercel CLI failed";
			const detail =
				stderr.trim() ||
				(isRateLimit
					? "Your Vercel account has reached a rate limit. See https://vercel.com/docs/platform/limits"
					: `vercel exited with code ${code}`);

			// Workflow command: percent-encode so the annotation stays one line.
			const encoded = detail
				.replace(/%/g, "%25")
				.replace(/\r/g, "")
				.replace(/\n/g, "%0A");
			console.log(`\n::error title=${title}::${encoded}`);

			const summaryPath = process.env.GITHUB_STEP_SUMMARY;
			if (summaryPath) {
				const heading = isRateLimit
					? "Vercel rate limit exceeded"
					: "Vercel CLI failed";
				const md = `\n## ${heading}\n\nExit code \`${code}\`.\n\n\`\`\`\n${detail}\n\`\`\`\n`;
				try {
					fs.appendFileSync(summaryPath, md);
				} catch {
					// Annotation already emitted; keep the original exit code.
				}
			}
		}
		// Don't process.exit(): the runner captures stdout over a pipe, and a hard
		// exit can drop the ::error:: annotation written above before it drains.
		process.exitCode = code ?? 1;
	});
}
