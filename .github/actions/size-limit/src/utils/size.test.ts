import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatBytes, parseSizeToBytes } from "./size.ts";

describe("formatBytes", () => {
	it("shows a limit the way package.json writes it", () => {
		assert.equal(formatBytes(3000), "3 kB");
		assert.equal(formatBytes(1700), "1.7 kB");
	});

	it("shows sizes under 1 kB in bytes", () => {
		assert.equal(formatBytes(0), "0 B");
		assert.equal(formatBytes(999), "999 B");
	});
});

describe("parseSizeToBytes", () => {
	it("reads decimal units like size-limit does", () => {
		assert.equal(parseSizeToBytes("711 B"), 711);
		assert.equal(parseSizeToBytes("3 kB"), 3000);
	});

	it("reads binary units", () => {
		assert.equal(parseSizeToBytes("2 KiB"), 2048);
	});
});
