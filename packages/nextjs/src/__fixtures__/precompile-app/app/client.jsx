"use client";

import { env } from "@/env";

function read(key) {
	try {
		return String(env[key]);
	} catch (error) {
		return error.message;
	}
}

export function Client() {
	return (
		<p id="client">
			{read("NEXT_PUBLIC_GREETING")} | {read("SECRET")}
		</p>
	);
}
