// Asks the TypeScript 7 language server what an editor would show.
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";

const root = new URL("./examples/", import.meta.url);
const server = spawn(
	new URL("./node_modules/ts7/bin/tsc", import.meta.url).pathname,
	["--lsp", "--stdio"],
);

let buffer = Buffer.alloc(0);
let lastId = 0;
const waiting = new Map();
const send = (message) => {
	const text = JSON.stringify({ jsonrpc: "2.0", ...message });
	server.stdin.write(
		`Content-Length: ${Buffer.byteLength(text)}\r\n\r\n${text}`,
	);
};
const ask = (method, params) =>
	new Promise((resolve) => {
		waiting.set(++lastId, resolve);
		send({ id: lastId, method, params });
	});
server.stdout.on("data", (data) => {
	buffer = Buffer.concat([buffer, data]);
	for (;;) {
		const end = buffer.indexOf("\r\n\r\n");
		if (end < 0) return;
		const size = Number(/Content-Length: (\d+)/i.exec(buffer.slice(0, end))[1]);
		if (buffer.length < end + 4 + size) return;
		const message = JSON.parse(buffer.slice(end + 4, end + 4 + size));
		buffer = buffer.slice(end + 4 + size);
		if (message.method && message.id !== undefined)
			send({
				id: message.id,
				result: message.params?.items?.map(() => null) ?? null,
			});
		else waiting.get(message.id)?.(message.result);
	}
});

const uri = (file) => new URL(`${file}.ts`, root).href;
const read = (file) => readFileSync(new URL(uri(file)), "utf8");
/** The last word of the last place `code` appears in. */
const at = (file, code) => {
	const text = read(file);
	const word = code.split(".").at(-1);
	const index = text.lastIndexOf(code) + code.length - word.length + 1;
	const lines = text.slice(0, index).split("\n");
	return {
		textDocument: { uri: uri(file) },
		position: { line: lines.length - 1, character: lines.at(-1).length },
	};
};
const places = (result) =>
	[result ?? []]
		.flat()
		.map((l) => `${l.uri.split("/").at(-1)}:${l.range.start.line + 1}`)
		.join(", ") || "nothing";

await ask("initialize", {
	processId: null,
	rootUri: root.href,
	capabilities: {},
});
send({ method: "initialized", params: {} });
for (const file of ["env", "auto", "by-hand", "show-origin"])
	send({
		method: "textDocument/didOpen",
		params: {
			textDocument: {
				uri: uri(file),
				languageId: "typescript",
				version: 1,
				text: read(file),
			},
		},
	});

for (const [file, code] of [
	["auto", "config.database.url"],
	["by-hand", "config.db.url"],
	["by-hand", "env.DATABASE_URL"],
	["show-origin", "tagged.database.url"],
	["show-origin", "full.database.DATABASE_URL"],
]) {
	const target = at(file, code);
	const hover = await ask("textDocument/hover", target);
	console.log(`${code} (${file}.ts)`);
	console.log(
		"  definition:",
		places(await ask("textDocument/definition", target)),
	);
	console.log(
		"  hover:     ",
		JSON.stringify(hover.contents.value ?? hover.contents),
	);
}
const references = await ask("textDocument/references", {
	...at("env", "DATABASE_URL"),
	context: { includeDeclaration: true },
});
console.log("references of DATABASE_URL:", places(references));
server.kill();
