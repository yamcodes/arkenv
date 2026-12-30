import { type ProxifiedModule, parseModule } from "magicast";
import { resolveDefaultExport } from "@/shared/magicast";
import type { Workspace } from "./plan";

export const NEXT_CONFIG_ENTRIES = [
	"@arkenv/nextjs/config",
	"@arkenv/nextjs/standard/config",
];

export function hasNextjsConfigWrapper(mod: ProxifiedModule): boolean {
	let config: ReturnType<typeof resolveDefaultExport>;
	try {
		config = resolveDefaultExport(mod);
	} catch {
		// Some valid initializers, such as conditional expressions, have no Magicast proxy.
		config = mod.exports.default;
	}
	return (
		config?.$type === "function-call" &&
		mod.imports.$items.some(
			({ from, imported, local }) =>
				NEXT_CONFIG_ENTRIES.includes(from) &&
				imported === "withArkEnv" &&
				local === config.$callee,
		)
	);
}

export async function isWrappedNextjsConfig(
	workspace: Workspace,
	cwd: string,
): Promise<boolean> {
	const file = await workspace.findNextjsConfig(cwd);
	if (!file) return false;

	try {
		return hasNextjsConfigWrapper(parseModule(await workspace.readFile(file)));
	} catch {
		return false;
	}
}
