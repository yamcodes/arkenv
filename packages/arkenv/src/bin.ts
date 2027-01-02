#!/usr/bin/env node
import path from "node:path";
import { shake } from "radashi";
import { version } from "../package.json";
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

	const { cli, logger, initUseCase, helpUseCase, checkUseCase } = compose(
		process.argv,
	);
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

	if (cli.versionRequested) {
		process.stdout.write(`${version}\n`);
		return;
	}

	const commands = {
		init: () => initUseCase.execute(shake(cli.initInput)),
		check: () => checkUseCase.execute(cli.checkInput),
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

/**
 * Ignore writes to a pipe that its reader has closed, as in `arkenv --help | head -1`.
 *
 * The command still runs to the end, so `init` doesn't stop halfway through
 * writing files, and `check` keeps its exit code.
 *
 * @param error The error that the output stream emitted
 */
function handleOutputError(error: NodeJS.ErrnoException) {
	if (error.code !== "EPIPE") throw error;
}

process.stdout.on("error", handleOutputError);
process.stderr.on("error", handleOutputError);

let isCrashing = false;

/**
 * Report an error that nothing else caught, then exit.
 *
 * @param message What kind of error it was
 * @param error The error to report
 */
async function crash(message: string, error: unknown) {
	// Reporting can fail too, for example on a full disk, and that error ends up here.
	if (isCrashing) process.exit(1);
	isCrashing = true;

	const logger = globalLogger ?? fallbackLogger;
	try {
		logger.fatal(message, error);
	} catch {
		// Already logged
	}
	await logger.flush();
	process.exit(1);
}

// Defense-in-depth for unforeseen errors
process.on("unhandledRejection", (err) => crash("Unhandled rejection", err));
process.on("uncaughtException", (err) => crash("Uncaught exception", err));

main();
