import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
	CallToolRequestSchema,
	ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { version } from "../../package.json";
import { resolveProjectRoot } from "./project-root";
import {
	AUDIT_TOOL_NAME,
	INIT_TOOL_NAME,
	runAuditTool,
	runInitTool,
} from "./tools";

const AUDIT_INPUT_SCHEMA = {
	type: "object",
	properties: {
		cwd: {
			type: "string",
			description:
				"Absolute path of the project root to scan. Defaults to the server's working directory, which may not be the project.",
		},
	},
} as const;

const INIT_INPUT_SCHEMA = {
	type: "object",
	properties: {
		cwd: {
			type: "string",
			description:
				"Absolute path of the project root. Defaults to the server's working directory, which may not be the project.",
		},
		extraArgs: {
			type: "array",
			items: { type: "string" },
			description:
				"Extra CLI flags such as --force after a documented refusal.",
		},
	},
} as const;

/**
 * Create the ArkEnv MCP server with `audit` and `init` tools.
 *
 * @returns Configured MCP server (not yet connected)
 */
export function createMcpServer(): Server {
	const server = new Server(
		{ name: "arkenv", version },
		{ capabilities: { tools: {} } },
	);

	server.setRequestHandler(ListToolsRequestSchema, async () => ({
		tools: [
			{
				name: AUDIT_TOOL_NAME,
				description:
					"Scan the project for unvalidated process.env / import.meta.env access, server secrets in client modules, public-prefix violations, and leftover v0 ambient .d.ts augmentations.",
				inputSchema: AUDIT_INPUT_SCHEMA,
			},
			{
				name: INIT_TOOL_NAME,
				description:
					"Scaffold ArkEnv by running `arkenv init --agent`. Then make every edit-file edit in the CLI result's nextActions, even when ok is true. Never pass --force unless a previous refusal's nextActions include a run-command with --force.",
				inputSchema: INIT_INPUT_SCHEMA,
			},
		],
	}));

	server.setRequestHandler(CallToolRequestSchema, async (request) => {
		const args = (request.params.arguments ?? {}) as {
			cwd?: string;
			extraArgs?: string[];
		};
		try {
			if (request.params.name === AUDIT_TOOL_NAME) {
				return await runAuditTool(resolveProjectRoot(args.cwd));
			}
			if (request.params.name === INIT_TOOL_NAME) {
				return await runInitTool(
					resolveProjectRoot(args.cwd),
					args.extraArgs ?? [],
				);
			}
		} catch (error) {
			return {
				content: [
					{
						type: "text" as const,
						text: error instanceof Error ? error.message : String(error),
					},
				],
				isError: true,
			};
		}
		return {
			content: [
				{
					type: "text" as const,
					text: `Unknown tool: ${request.params.name}`,
				},
			],
			isError: true,
		};
	});

	return server;
}

/**
 * Connect the MCP server over stdio.
 */
export async function startMcpServer(): Promise<void> {
	const server = createMcpServer();
	const transport = new StdioServerTransport();
	await server.connect(transport);
}
