import { collectSourceFiles } from "@repo/audit";
import {
	ClackPromptAdapter,
	JitiSchemaLoaderAdapter,
	NodeProjectScannerAdapter,
	NodeWorkspace,
} from "@/adapters";
import { CLI } from "./cli";
import {
	AuditUseCase,
	CheckUseCase,
	HelpUseCase,
	InitUseCase,
} from "./commands";

/**
 * Bootstraps the application's dependency graph by composing
 * the core CLI instance with its adapters and use cases.
 *
 * @param argv Command line arguments.
 * @param options Optional overrides for testing or embedding.
 * @returns The composed instances.
 */
export function compose(
	argv: string[],
	options: { jitiAliases?: Record<string, string> } = {},
) {
	const cli = new CLI(argv);
	const logger = cli.logger;
	const workspace = new NodeWorkspace(cli.isQuiet, logger.stdio, logger);
	const prompt = new ClackPromptAdapter();
	const scanner = new NodeProjectScannerAdapter(logger);
	const jitiOptions = options.jitiAliases
		? { jitiAliases: options.jitiAliases }
		: {};
	const schemaLoader = new JitiSchemaLoaderAdapter(jitiOptions);

	const initUseCase = new InitUseCase(logger, workspace, prompt, scanner);
	const checkUseCase = new CheckUseCase(
		logger,
		workspace,
		scanner,
		schemaLoader,
	);
	const auditUseCase = new AuditUseCase(
		logger,
		workspace,
		scanner,
		schemaLoader,
		collectSourceFiles,
	);
	const helpUseCase = new HelpUseCase(logger);

	return {
		cli,
		logger,
		workspace,
		prompt,
		initUseCase,
		checkUseCase,
		auditUseCase,
		helpUseCase,
		schemaLoader,
	};
}
