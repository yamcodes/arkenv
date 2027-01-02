import { env } from "@/env";
import { Client } from "./client";

export default function Page() {
	return (
		<main>
			<p id="server">
				{env.SECRET} {env.PORT} {typeof env.PORT} {env.NEXT_PUBLIC_GREETING}
			</p>
			<Client />
		</main>
	);
}
