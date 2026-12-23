/**
 * Rewrite the workspace catalog pin for `arktype`.
 *
 * CI uses this to run `@arkenv/core` against ArkType 3 without changing the
 * default ArkType 2 catalog. Pass a version or range, or `--restore` to put
 * the pin back from git HEAD.
 *
 * Usage:
 *   node scripts/override-arktype.js "^3.0.0"
 *   node scripts/override-arktype.js --restore
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";

const arg = process.argv[2];
if (!arg) {
	console.error("Missing version or --restore flag");
	process.exit(1);
}

const packageJsonPath = "package.json";
const pkg = JSON.parse(fs.readFileSync(packageJsonPath, "utf8"));
const catalog = pkg.workspaces?.catalog;

if (!catalog || typeof catalog.arktype !== "string") {
	console.error("No workspaces.catalog.arktype pin found in package.json");
	process.exit(1);
}

/**
 * Read the committed catalog pin for `arktype` from git HEAD.
 *
 * @returns The catalog version or range stored on HEAD
 * @throws When HEAD package.json has no catalog pin
 */
function readHeadCatalogPin() {
	const headPkg = JSON.parse(
		execFileSync("git", ["show", "HEAD:package.json"], { encoding: "utf8" }),
	);
	const pin = headPkg.workspaces?.catalog?.arktype;
	if (typeof pin !== "string" || pin.trim() === "") {
		throw new Error("HEAD package.json has no workspaces.catalog.arktype pin");
	}
	return pin;
}

if (arg === "--restore") {
	catalog.arktype = readHeadCatalogPin();
	fs.writeFileSync(packageJsonPath, `${JSON.stringify(pkg, null, "\t")}\n`);
	console.log(
		`Successfully restored workspaces.catalog.arktype to ${catalog.arktype}`,
	);
	process.exit(0);
}

catalog.arktype = arg;
fs.writeFileSync(packageJsonPath, `${JSON.stringify(pkg, null, "\t")}\n`);
console.log(`Successfully set workspaces.catalog.arktype to ${arg}`);
