// Runs every example against .env. Try it: delete STRIPE_WEBHOOK_SECRET or
// STORAGE_BUCKET from .env, run it again, and compare the errors.
const examples = ["today", "groups"];

for (const name of examples) {
	console.log(`\n${name}`);
	try {
		const { env } = await import(`./examples/${name}.ts`);
		console.log(env);
	} catch (error) {
		console.log(error instanceof Error ? error.message : error);
	}
}

export {};
