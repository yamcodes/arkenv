import { execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
	assertPackagesStandardIsolation,
	assertStandardPackageIsolated,
	resolvePackageDirs,
} from "./standard-isolation.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.join(__dirname, "..");

console.log("🔍 Running Static Analysis Verification on built artifacts...");

// 1. Check @arkenv/standard for forbidden references
try {
	const { entries, declarations } = await assertStandardPackageIsolated(
		path.join(rootDir, "packages/standard"),
	);
	console.log(
		`✅ Passed: @arkenv/standard (${entries.length} entries, ${declarations.length} type files)`,
	);
} catch (error) {
	console.error(`❌ ${error instanceof Error ? error.message : String(error)}`);
	process.exit(1);
}

// 2. Guard integration `/standard` entries (import graph isolation)
console.log(
	"\n🔒 Verifying integration /standard entries never import arktype or @arkenv/core...",
);
try {
	await assertPackagesStandardIsolation(
		resolvePackageDirs(rootDir, [
			"packages/vite-plugin",
			"packages/bun-plugin",
			"packages/nextjs",
			"packages/nuxt",
		]),
	);
} catch (error) {
	console.error(`❌ ${error instanceof Error ? error.message : String(error)}`);
	process.exit(1);
}

// 3. Check bundle size limits
console.log("\n📦 Running size-limit validation...");
try {
	execSync("nub run --filter @arkenv/core --filter @arkenv/standard size", {
		cwd: rootDir,
		stdio: "inherit",
	});
	console.log("✅ Passed: size-limit validation");
} catch {
	console.error("❌ Error: size-limit validation failed");
	process.exit(1);
}

console.log("\n✨ All artifact verifications passed successfully!");
