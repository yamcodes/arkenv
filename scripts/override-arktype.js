/**
 * Rewrite the workspace catalog pins for `arktype` and `@ark/attest`.
 *
 * CI uses this to run `@arkenv/core` against ArkType 2 without changing the
 * default ArkType 3 catalog. Pass a version or range, or `--restore` to put
 * the pins back from git HEAD.
 *
 * Usage:
 *   node scripts/override-arktype.js "2.2.5"
 *   node scripts/override-arktype.js --restore
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";

// Last release that depends on ArkType 2. Later ones need ArkType 3 as a peer,
// and would get the overridden version instead.
const ATTEST_FOR_ARKTYPE_2 = "0.58.1";

const arg = process.argv[2];
if (!arg) {
	console.error("Missing version or --restore flag");
	process.exit(1);
}

const packageJsonPath = "package.json";
const pkg = JSON.parse(fs.readFileSync(packageJsonPath, "utf8"));
const catalog = pkg.workspaces?.catalog;

for (const name of ["arktype", "@ark/attest"]) {
	if (typeof catalog?.[name] !== "string") {
		console.error(`No workspaces.catalog pin for ${name} in package.json`);
		process.exit(1);
	}
}

/**
 * Read a committed catalog pin from git HEAD.
 *
 * @param name The package name in the catalog
 * @returns The catalog version or range stored on HEAD
 * @throws When HEAD package.json has no catalog pin
 */
function readHeadCatalogPin(name) {
	const headPkg = JSON.parse(
		execFileSync("git", ["show", "HEAD:package.json"], { encoding: "utf8" }),
	);
	const pin = headPkg.workspaces?.catalog?.[name];
	if (typeof pin !== "string" || pin.trim() === "") {
		throw new Error(
			`HEAD package.json has no workspaces.catalog pin for ${name}`,
		);
	}
	return pin;
}

if (arg === "--restore") {
	catalog.arktype = readHeadCatalogPin("arktype");
	catalog["@ark/attest"] = readHeadCatalogPin("@ark/attest");
	fs.writeFileSync(packageJsonPath, `${JSON.stringify(pkg, null, "\t")}\n`);
	console.log(
		`Successfully restored workspaces.catalog.arktype to ${catalog.arktype}`,
	);
	process.exit(0);
}

catalog.arktype = arg;
catalog["@ark/attest"] = ATTEST_FOR_ARKTYPE_2;
fs.writeFileSync(packageJsonPath, `${JSON.stringify(pkg, null, "\t")}\n`);
console.log(`Successfully set workspaces.catalog.arktype to ${arg}`);
