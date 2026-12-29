import { app } from "./app";
import { env } from "./env";

app.listen(env.PORT);

console.log(`🦊 Elysia is running at http://localhost:${env.PORT}`);
