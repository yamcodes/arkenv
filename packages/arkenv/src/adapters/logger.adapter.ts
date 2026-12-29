import type { Refusal } from "@/shared/errors";
import type { LoggerPort } from "@/shared/ports";
import type {
	CompletedEnvelope,
	Diagnostic,
	ErroredEnvelope,
} from "@/shared/protocol";
import {
	JsonReporter,
	type Reporter,
	SilentReporter,
	type Spinner,
	TextReporter,
} from "./reporters";

/**
 * Options for configuring the CLI logger.
 */
export type LoggerOptions = {
	isQuiet: boolean;
	isJson: boolean;
	isYes?: boolean;
	reporter?: Reporter;
};

/**
 * Adapter implementation for the LoggerPort.
 * Handles different output formats (text, JSON, silent).
 */
export class Logger implements LoggerPort {
	private originalStdoutWrite = process.stdout.write;
	private reporter: Reporter;

	constructor(private options: LoggerOptions) {
		if (options.reporter) {
			this.reporter = options.reporter;
		} else if (options.isJson) {
			this.reporter = new JsonReporter();
		} else if (options.isQuiet) {
			this.reporter = new SilentReporter();
		} else {
			this.reporter = new TextReporter();
		}
	}

	get isJson(): boolean {
		return this.options.isJson;
	}

	debug(message: string) {
		this.reporter.log(message);
	}

	info(message: string) {
		this.reporter.info(message);
	}

	warn(message: string) {
		this.reporter.warn(message);
	}

	error(message: string) {
		this.reporter.error(message);
	}

	success(message: string) {
		this.reporter.success(message);
	}

	step(message: string) {
		this.reporter.step(message);
	}

	note(message: string, title?: string) {
		this.reporter.note(message, title);
	}

	log(message: string) {
		this.reporter.log(message);
	}

	spinner(): Spinner {
		return this.reporter.spinner();
	}

	json(data: unknown) {
		this.reporter.json(data);
	}

	get stdio() {
		return this.options.isJson
			? ([process.stdin, process.stderr, process.stderr] as const)
			: ("inherit" as const);
	}

	interactiveStdout(enable: boolean) {
		if (!this.options.isJson || this.options.isYes) return;

		if (enable) {
			process.stdout.write = process.stderr.write.bind(process.stderr);
		} else {
			process.stdout.write = this.originalStdoutWrite;
		}
	}

	cancel(message: string, commandId = "cli") {
		this.reporter.cancel(message, commandId);
	}

	fatal(message: string, error?: unknown, commandId = "cli"): never {
		this.reporter.fatal(message, error, commandId);
	}

	refuse(refusal: Refusal, commandId = "init") {
		this.reporter.refuse(refusal, commandId);
	}

	finish(
		message: string,
		details?: Record<string, unknown>,
		commandId = "init",
		diagnostics?: Diagnostic[],
	) {
		this.reporter.finish(message, details, commandId, diagnostics);
	}

	reportCompleted(envelope: CompletedEnvelope) {
		this.reporter.reportCompleted(envelope);
	}

	reportErrored(envelope: ErroredEnvelope) {
		this.reporter.reportErrored(envelope);
	}

	async flush() {
		await this.reporter.flush();
	}
}
