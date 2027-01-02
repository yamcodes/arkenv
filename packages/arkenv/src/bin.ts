#!/usr/bin/env node
import path from "node:path";
import { shake } from "radashi";
import { Logger } from "./adapters/logger.adapter";
import { compose } from "./cli/composition";

const fallbackLogger = new Logger({ isQuiet: false, isJson: false });

let globalLogger: Logger | undefined;
let isShuttingDown = false;

/**
 * Get the folder that a script runner such as `npm run` was started in.
 *
 * `yarn dlx` sets `INIT_CWD` to its own temporary project, and only the working
 * directory points to the user's project.
 */
function getInitCwd(): string | undefined {
	const { INIT_CWD, PROJECT_CWD } = process.env;
	if (!INIT_CWD || INIT_CWD !== PROJECT_CWD) return INIT_CWD;

	const cwdFromProject = path.relative(PROJECT_CWD, process.cwd());
	const isOutside =
		cwdFromProject.split(path.sep)[0] === ".." ||
		path.isAbsolute(cwdFromProject);
	return isOutside ? undefined : INIT_CWD;
}

/**
 * Compose the CLI, dispatch the requested command, and handle fatal failures.
 */
async function main() {
	const initCwd = getInitCwd();
	if (initCwd) {
		try {
			process.chdir(initCwd);
		} catch {
			// Fallback to process.cwd() if directory change fails
		}
	}

	const {
		cli,
		logger,
		initUseCase,
		helpUseCase,
		checkUseCase,
		compileUseCase,
	} = compose(process.argv);
	globalLogger = logger;

	setupGracefulShutdown(logger, cli.command);

	if (cli.validationError) {
		logger.error(cli.validationError);
		await helpUseCase.execute();
		await logger.flush();
		process.exit(2);
	}

	if (cli.helpRequested) {
		await helpUseCase.execute();
		await logger.flush();
		process.exit(0);
	}

	const commands = {
		init: () => initUseCase.execute(shake(cli.initInput)),
		check: () => checkUseCase.execute(cli.checkInput),
		compile: () => compileUseCase.execute(cli.compileInput),
	} as const;

	const handler = cli.command
		? commands[cli.command as keyof typeof commands]
		: undefined;

	if (!handler) {
		if (cli.command) {
			logger.error(`Unknown command: ${cli.command}`);
		} else {
			logger.error("Missing command.");
		}
		await helpUseCase.execute();
		await logger.flush();
		process.exit(2);
	}

	try {
		const result = await handler();
		if (typeof result === "number") {
			await logger.flush();
			process.exit(result);
		}
		if (!result) {
			await logger.flush();
			process.exit(2);
		}
		await logger.flush();
		process.exit(0);
	} catch (error) {
		try {
			logger.fatal("An unexpected error occurred", error, cli.command || "cli");
		} catch {
			// Ignore throw from fatal as we are already handling the error
		}
		await logger.flush();
		process.exit(1);
	}
}

/**
 * Install signal handlers that cancel prompts and flush logs before exiting.
 *
 * @param logger The active logger instance to flush on shutdown
 * @param commandId The active command name
 */
function setupGracefulShutdown(logger: any, commandId?: string) {
	/**
	 * Flush the current prompt and logger state before exiting with a signal code.
	 *
	 * @param code The process exit code
	 */
	const shutdown = async (code: number) => {
		if (isShuttingDown) {
			process.exit(code);
		}
		isShuttingDown = true;

		// Force exit after 2 seconds if graceful shutdown hangs
		const timeout = setTimeout(() => {
			process.exit(code);
		}, 2000);
		timeout.unref();

		if (logger.interactiveStdout) {
			logger.interactiveStdout(false);
		}

		try {
			logger.cancel("Operation cancelled.", commandId);
			await logger.flush();
		} catch (err) {
			// Best-effort logging on shutdown failure
			if (logger.error) {
				logger.error("Logger failed during shutdown", err);
			}
		} finally {
			process.exit(code === 130 ? 3 : code);
		}
	};

	process.on("SIGINT", () => shutdown(130));
	process.on("SIGTERM", () => shutdown(143));
}

main();

// Defense-in-depth for unforeseen async rejections
process.on("unhandledRejection", async (err) => {
	const logger = globalLogger ?? fallbackLogger;
	try {
		logger.fatal("Unhandled rejection", err);
	} catch {
		// Already logged
	}
	await logger.flush();
	process.exit(1);
});

process.on("uncaughtException", async (err) => {
	const logger = globalLogger ?? fallbackLogger;
	try {
		logger.fatal("Uncaught exception", err);
	} catch {
		// Already logged
	}
	await logger.flush();
	process.exit(1);
});
