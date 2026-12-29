import { defineHandler, HTTPError } from "nitro";
import { env } from "../../env";

const books = ["Dune", "Emma", "Ulysses"];

export default defineHandler((event) => {
	if (event.req.headers.get("authorization") !== `Bearer ${env.API_TOKEN}`) {
		throw new HTTPError({ status: 401 });
	}
	return books.slice(0, env.MAX_ITEMS);
});
