import { Hono } from "hono";
import { bearerAuth } from "hono/bearer-auth";
import { env } from "./env";

const books = ["Dune", "Emma", "Ulysses"];

const app = new Hono<{ Bindings: Env }>();

app.get("/", (c) => c.text("Hello Hono!"));
app.use("/books", bearerAuth({ token: env.API_TOKEN }));
app.get("/books", (c) => c.json(books.slice(0, env.MAX_ITEMS)));

export default app;
