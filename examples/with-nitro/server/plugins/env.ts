import { definePlugin } from "nitro";
// Nitro loads a route when it's first requested. Importing `env` in a plugin
// validates it when the server starts.
import "../../env";

export default definePlugin(() => {});
