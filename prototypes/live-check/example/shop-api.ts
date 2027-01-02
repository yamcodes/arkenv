// A local API: accepts one key, and can be told to rate limit or hang.
import { createServer } from "node:http";

createServer((request, response) => {
	const key = request.headers.authorization?.replace("Bearer ", "");
	if (key === "hang-forever") return;
	response.statusCode =
		key === "shop-good-key" ? 200 : key === "rate-limited" ? 429 : 401;
	response.end();
}).listen(4010);
