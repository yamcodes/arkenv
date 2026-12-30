/**
 * Set up ArkEnv in brand-new framework apps, the way a user would.
 *
 * Publishes every package to a local registry, creates each app with the
 * framework's own create command, then runs `arkenv init`, `arkenv check` and
 * a production build. Workspace links hide missing dependencies and bundling
 * errors, so nothing here resolves to the workspace.
 *
 * The `-released` apps use the new CLI with the libraries that pnpm installs from
 * npm today, because `init` has to work with those too.
 *
 * The `example-` app starts from `init --example`, which downloads the example
 * from `main` on GitHub, not from this checkout.
 *
 * The `tanstack-addon` app gets ArkEnv from our TanStack CLI add-on instead of
 * `init`. It needs Python, to serve the add-on's files.
 *
 * The `next-docker` app follows the Next.js and Docker guide, with the code on that
 * page. It needs Docker.
 *
 * Usage: nub run test:new-apps [app...]   (all apps when none is given)
 */

import { spawn, spawnSync } from "node:child_process";
import {
	appendFileSync,
	existsSync,
	globSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { delimiter, dirname, join, relative } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { resolveSystemNpmInvocation } from "./npm-invocation.js";
import {
	restorePackageJsonSnapshots,
	rewriteWorkspacePackageJsons,
} from "./rewrite-publish-protocols.js";

const rootDir = dirname(dirname(fileURLToPath(import.meta.url)));
const LEAK = "hunter2leak";

const next = {
	create: "npx -y create-next-app@latest app --yes --skip-install",
	page: "app/page.tsx",
	start: "node_modules/.bin/next start",
};
const nuxt = {
	create:
		"npx -y nuxi@latest init app --template minimal --no-install --packageManager npm --gitInit=false",
	page: "app/app.vue",
	start: "node --env-file=.env .output/server/index.mjs",
};
const vite = {
	create: "npx -y create-vite@latest app --template react-ts --no-interactive",
	page: "src/App.tsx",
	clientJs: "dist/**/*.js",
};

/**
 * `pm` installs and builds the app. `run` starts the CLI, and is `npx` where
 * people follow the docs in a project that uses another package manager. `node`
 * is the Node.js version for all of it. `released` takes the libraries from npm,
 * with pnpm's default release age limit.
 */
const apps = {
	next,
	// The newest Next.js that can't bundle ArkType 3.
	"next-14": {
		...next,
		create:
			"npx -y create-next-app@14.2.4 app --ts --app --no-src-dir --no-eslint --no-tailwind --import-alias @/* --skip-install",
	},
	// CI only uses the version in `.node-version`. These are the other supported ones.
	"next-node-22": { ...next, node: "22" },
	"next-node-24": { ...next, node: "24" },
	"next-pnpm": { ...next, pm: "pnpm", run: "pnpm dlx" },
	// Bun leaves no trace in `node_modules`, so `init` has to go by its lockfile.
	"next-bun": { ...next, pm: "bun" },
	"next-nub": { ...next, pm: "nub", run: "nubx -y" },
	"next-docker": { ...next, docker: true },
	// vinext runs Next.js apps on Vite, and its new apps don't have `next`.
	vinext: {
		create:
			"npx -y create-vinext-app@latest app --platform node --use-npm --skip-install --disable-git --yes",
		// The Vite setup would add a `VITE_` starter variable instead.
		variable: "NEXT_PUBLIC_API_URL",
		page: "app/page.tsx",
		start: "node_modules/.bin/vinext start",
	},
	nuxt,
	vite,
	// `yarn dlx` runs in a temporary project of its own, and Yarn 1 doesn't have it.
	"vite-yarn": { ...vite, pm: "yarn", run: "yarn dlx" },
	"vite-vercel": { ...vite, initArgs: "--preset vercel" },
	// Its Vite config exports a variable. Installing also writes the route tree, which
	// would otherwise be an uncommitted change after the first build.
	"tanstack-start": {
		create:
			"npx -y @tanstack/cli@latest create app --package-manager npm --no-git --no-intent --yes",
		page: "src/routes/index.tsx",
		clientJs: "dist/client/**/*.js",
		start: "node_modules/.bin/vite preview --port $PORT",
	},
	// Same framework package as `tanstack-start`, so `init` has to go by the config file.
	"tanstack-rsbuild": {
		create:
			"npx -y @tanstack/cli@latest create app --build-tool rsbuild --package-manager npm --no-git --no-intent --yes",
		// The Vite setup would add a `VITE_` starter variable instead.
		variable: "PUBLIC_API_URL",
		page: "src/routes/index.tsx",
		clientJs: "dist/client/**/*.js",
		start: "node_modules/.bin/srvx --prod -s ../client dist/server/index.js",
	},
	// The add-on sets up everything, so `init` doesn't run. It's the only app here with
	// Valibot, and the two added keys show that values are converted.
	"tanstack-addon": {
		create: `python3 -m http.server $PORT --bind 127.0.0.1 --directory "${join(rootDir, "apps/www/public/tanstack")}" & server=$!; npx -y @tanstack/cli@latest create app --package-manager npm --no-git --no-intent --yes --add-ons http://127.0.0.1:$PORT/info.json --add-on-config '{"arkenv":{"validator":"valibot"}}'; status=$?; kill $server; [ $status = 0 ] && cd app && printf 'RETRIES=3\\nDEBUG=true\\n' >> .env.example && cp .env.example .env && perl -pi -e 's/arkenv\\(\\{/arkenv({\\n  RETRIES: v.number(),\\n  DEBUG: v.boolean(),/' src/env.ts`,
		init: false,
		variable: "RETRIES",
		integer: "v.number()",
		page: "src/routes/index.tsx",
		start: "node_modules/.bin/vite preview --port $PORT",
	},
	rsbuild: {
		create: "npx -y create-rsbuild@latest -d app -t react-ts",
		page: "src/App.tsx",
		clientJs: "dist/**/*.js",
	},
	// The template has no build script, always uses port 3000, and has a TypeScript
	// setting that `init` refuses.
	elysia: {
		create: `bun create elysia app && cd app && npm pkg set scripts.build="bun build --target bun --outdir dist src/index.ts" && perl -pi -e 's/listen\\(3000\\)/listen(env.PORT)/' src/index.ts && perl -pi -e 's/"moduleResolution": "node"/"moduleResolution": "bundler"/' tsconfig.json && printf "\\ndist\\n" >> .gitignore`,
		pm: "bun",
		run: "bunx",
		variable: "PORT",
		// `bun build` bundles the code without running it.
		buildValidates: false,
		page: "src/index.ts",
		start: "bun dist/index.js",
	},
	// The template has no build script, and doesn't list TypeScript.
	"hono-bun": {
		create: `npx -y create-hono@latest app --template bun --pm bun --install && cd app && npm pkg set scripts.build="bun build --target bun --outdir dist src/index.ts" && printf "\\ndist\\n" >> .gitignore`,
		pm: "bun",
		run: "bunx",
		variable: "PORT",
		// `bun build` bundles the code without running it.
		buildValidates: false,
		page: "src/index.ts",
		start: "bun dist/index.js",
	},
	bun: {
		create: "mkdir app && cd app && bun init --react",
		pm: "bun",
		run: "bunx",
		// The template reads this one, so `init` doesn't add its starter variables.
		variable: "NODE_ENV",
		// `bun build` on the command line doesn't run plugins.
		buildValidates: false,
		page: "src/App.tsx",
	},
	nest: {
		create:
			"npx -y @nestjs/cli@latest new app -p npm --skip-install --no-observe --skip-skills",
		variable: "PORT",
		// `nest build` compiles the code without running it.
		buildValidates: false,
		page: "src/main.ts",
		importExtension: ".js",
		start: "node --env-file=.env dist/main.js",
	},
	"hono-workers": {
		create:
			"npx -y create-hono@latest app --template cloudflare-workers --pm npm --install",
		variable: "PORT",
		// A Worker gets its secrets when it starts, so its build can't need them.
		buildValidates: false,
		page: "src/index.ts",
		start: "node_modules/.bin/cf dev --port $PORT",
	},
	// The API server template, with the Vite config from Nitro's testing guide. Its
	// static page would answer `/` even with a broken server, so the route takes its
	// place.
	nitro: {
		create: `npx -y nitro@latest create app --template rolldown --no-install && cd app && npm pkg set devDependencies.vite=latest devDependencies.vitest=latest && printf 'import { nitro } from "nitro/vite";\nimport { defineConfig } from "vite";\n\nexport default defineConfig({ plugins: [nitro()] });\n' > vite.config.ts && rm -r public && mkdir server/routes && mv server/api/hello.ts server/routes/index.ts`,
		variable: "PORT",
		// The server validates when it starts, so its build can't need the secrets.
		buildValidates: false,
		page: "server/routes/index.ts",
		start: "node --env-file=.env .output/server/index.mjs",
	},
	// The default template: a frontend and a server in one Vite build.
	"nitro-vite": {
		create: "npx -y nitro@latest create app --template vite --no-install",
		page: "app/main.ts",
		clientJs: ".output/public/assets/*.js",
		start: "node --env-file=.env .output/server/index.mjs",
	},
	// These also cover `npx` in a pnpm project.
	"next-released": { ...next, pm: "pnpm", released: true },
	"nuxt-released": { ...nuxt, pm: "pnpm", released: true },
	"vite-released": { ...vite, pm: "pnpm", released: true },
	// pnpm stops on build scripts that nobody approved, and this example has one.
	"example-pnpm": { example: "basic", pm: "pnpm", run: "pnpm dlx" },
};

const names = process.argv.slice(2);
for (const name of names) {
	if (!(name in apps)) {
		console.error(
			`Unknown app "${name}". Use: ${Object.keys(apps).join(", ")}`,
		);
		process.exit(1);
	}
}

const build = spawnSync("nub", ["run", "build:packages"], {
	cwd: rootDir,
	stdio: "inherit",
});
assert(build.status === 0, "The packages did not build");

const workDir = mkdtempSync(join(tmpdir(), "arkenv-new-apps-"));
const port = await freePort();
const toolsDir = join(workDir, "tools");
const registry = `http://127.0.0.1:${port}/`;

// `nub run` puts its own Node.js wrapper, module paths and npm_* variables in the
// environment. A user's terminal has none of them.
const env = Object.fromEntries(
	Object.entries(process.env).filter(
		([key]) =>
			!/^(npm_|pnpm_|nub_|init_cwd$|node$|node_(env|options|path)$)/i.test(key),
	),
);
Object.assign(env, {
	PATH: [
		join(toolsDir, "node_modules/.bin"),
		dirname(process.execPath),
		...process.env.PATH.split(delimiter).filter(
			(entry) => !entry.startsWith(rootDir) && !entry.includes("nub-node-shim"),
		),
	].join(delimiter),
	CI: "1",
	GIT_AUTHOR_NAME: "test",
	GIT_AUTHOR_EMAIL: "test@example.com",
	GIT_COMMITTER_NAME: "test",
	GIT_COMMITTER_EMAIL: "test@example.com",
	NEXT_TELEMETRY_DISABLED: "1",
	NUXT_TELEMETRY_DISABLED: "1",
	NO_PROXY: [env.NO_PROXY, "127.0.0.1"].filter(Boolean).join(),
	BUN_CONFIG_REGISTRY: registry,
	BUN_INSTALL_CACHE_DIR: join(workDir, "bun-cache"),
	NPM_CONFIG_USERCONFIG: join(workDir, ".npmrc"),
});
// Only ArkEnv comes from the local registry. The apps' own dependencies are
// downloaded from npm directly, which is faster and more reliable.
// Without its own cache, npx would reuse an earlier build of the same version.
// Nub and pnpm refuse packages that are under a day old, and Nub also those
// without trust metadata.
writeFileSync(
	env.NPM_CONFIG_USERCONFIG,
	`@arkenv:registry=${registry}
cache=${join(workDir, "npm-cache")}
minimum-release-age=0
trust-policy=off
`,
);
env.PNPM_CONFIG_MINIMUM_RELEASE_AGE = "0";
// Yarn doesn't read npm's config.
Object.assign(env, {
	YARN_ENABLE_IMMUTABLE_INSTALLS: "false",
	YARN_ENABLE_TELEMETRY: "0",
	YARN_GLOBAL_FOLDER: join(workDir, "yarn"),
	// The template's `tsc` doesn't work with Plug'n'Play.
	YARN_NODE_LINKER: "node-modules",
	YARN_NPM_MINIMAL_AGE_GATE: "0",
	YARN_NPM_REGISTRY_SERVER: registry,
	YARN_UNSAFE_HTTP_WHITELIST: "127.0.0.1",
});

const releasedEnv = {
	NPM_CONFIG_USERCONFIG: join(workDir, "released.npmrc"),
	PNPM_CONFIG_MINIMUM_RELEASE_AGE: undefined,
	// Nuxt's template has dependencies whose build scripts nobody approved yet.
	PNPM_CONFIG_STRICT_DEP_BUILDS: "false",
};
// `init` runs with the local registry as its default, so npm has to be named.
writeFileSync(
	releasedEnv.NPM_CONFIG_USERCONFIG,
	`@arkenv:registry=https://registry.npmjs.org/
cache=${join(workDir, "released-npm-cache")}
`,
);

/** @type {string[]} */
const failed = [];
const verdaccio = await startRegistry();
try {
	await logIn();
	publishPackages();
	for (const name of names.length > 0 ? names : Object.keys(apps)) {
		console.log(`\n=== ${name} ===`);
		try {
			await testApp(name, apps[name]);
			console.log(`✅ ${name}`);
		} catch (error) {
			failed.push(name);
			console.error(`❌ ${name}: ${error.message}`);
		}
	}
} finally {
	verdaccio.kill();
	rmSync(workDir, { recursive: true, force: true });
}

if (failed.length > 0) {
	console.error(`\nFailed: ${failed.join(", ")}`);
	process.exit(1);
}

/**
 * Check whether an app fails with the CLI that is on npm too. A problem in the
 * released libraries must not block the release that fixes it.
 */
async function failsWithReleasedCli(name) {
	console.log(`\n=== ${name}, with the released CLI ===`);
	const app = { ...apps[name], releasedCli: true };
	const created = await createApp(`${name}-cli`, app);
	try {
		await setUpArkEnv(app, created);
		return false;
	} catch {
		return true;
	}
}

async function testApp(name, app) {
	if (app.example) return testExample(name, app);
	const created = await createApp(name, app);
	if (app.docker) return testDockerGuide(created);
	try {
		await setUpArkEnv(app, created);
	} catch (error) {
		if (!app.released) throw error;
		if (!(await failsWithReleasedCli(name))) {
			throw new Error(
				`${error.message}. The released CLI works with these libraries, so init now needs a newer one. Release the library first, and use it in init at least a day later. See docs/design/init-library-versions.md.`,
			);
		}
		console.log(
			`::warning::${name} also fails with the released CLI, so this build didn't cause it: ${error.message}`,
		);
	}
}

/**
 * Create a project from an example, and start it.
 */
function testExample(name, { example, pm, run }) {
	const parent = join(workDir, name);
	mkdirSync(parent);
	expectSuccess(
		runShell(`${run} arkenv init app --example ${example} --yes`, parent, {
			PNPM_CONFIG_REGISTRY: registry,
		}),
	);
	expectSuccess(runShell(`${pm} run start`, join(parent, "app")));
}

/**
 * Build and run a Docker image with the code from the Next.js and Docker guide.
 */
async function testDockerGuide({ cwd, appEnv, sh, arkenv }) {
	const guide = readFileSync(
		join(rootDir, "apps/www/content/docs/guides/nextjs-docker.mdx"),
		"utf8",
	);
	const codeFor = (file) => {
		const start = guide.indexOf(` title="${file}"\n`);
		assert(start !== -1, `The guide has no ${file}`);
		const code = guide.slice(guide.indexOf("\n", start) + 1);
		return code.slice(0, code.search(/^ *```/m));
	};
	const edit = (file, from, to) => {
		const source = readFileSync(join(cwd, file), "utf8");
		assert(source.includes(from), `${file} doesn't include "${from}"`);
		writeFileSync(join(cwd, file), source.replace(from, to));
	};

	expectSuccess(arkenv("init --yes"));
	assert(existsSync(join(cwd, ".env")), "init created no .env to leave out");
	for (const file of [
		"Dockerfile",
		".dockerignore",
		"env.ts",
		"app/page.tsx",
		"app/client-widget.tsx",
	]) {
		writeFileSync(join(cwd, file), codeFor(file));
	}
	edit("next.config.ts", "NextConfig = {", '$&\n\toutput: "standalone",');
	// The page is from a later section, which adds this variable.
	edit("env.ts", "arkenv({", '$&\n\tAPI_URL: "string.url",');
	edit("Dockerfile", "RUN npm ci", "ENV API_URL=https://build.example.com\n$&");

	const image = `arkenv-new-apps-${port}`;
	try {
		// The lockfile points to the local registry, which only the host can reach.
		expectSuccess(
			sh(
				`docker build --network host --build-arg NEXT_PUBLIC_API_URL=https://public.example.com -t ${image} .`,
			),
		);
		const files = sh(`docker run --rm ${image} ls -A`);
		expectSuccess(files);
		assert(!/^\.env/m.test(files.output), "The image contains .env");
		await expectPage(
			`docker run --rm -p $PORT:3000 -e DATABASE_URL=postgres://db/app -e API_URL=https://container.example.com ${image}`,
			cwd,
			appEnv,
			"https://container.example.com",
		);
	} finally {
		sh(`docker image rm --force ${image}`);
	}
}

/**
 * Create one app with the framework's own command, and install it.
 */
async function createApp(name, app) {
	const { pm = "npm", run = "npx -y" } = app;
	const parent = join(workDir, name);
	mkdirSync(parent);
	const appEnv = {
		...(app.node && useNode(app.node)),
		...(app.released && releasedEnv),
	};
	const createPort = String(await freePort());
	expectSuccess(runShell(app.create, parent, { ...appEnv, PORT: createPort }));
	// Bun sometimes creates the app in a folder named "init" inside this one.
	const [manifest] = globSync("app/{,init/}package.json", { cwd: parent });
	assert(manifest, `"${app.create}" created no package.json`);
	const cwd = join(parent, dirname(manifest));
	const sh = (command) => runShell(command, cwd, appEnv);
	const arkenv = (args) =>
		runShell(`${run} arkenv ${args}`, cwd, {
			...appEnv,
			// pnpm ignores the npm variable, and would run the CLI that is on npm.
			...(!app.releasedCli && {
				NPM_CONFIG_REGISTRY: registry,
				PNPM_CONFIG_REGISTRY: registry,
			}),
		});
	expectSuccess(sh(`${pm} install`));
	// `init` refuses to run on uncommitted changes.
	expectSuccess(
		sh("git init -q && git add -A && git commit -q --allow-empty -m app"),
	);
	return { cwd, appEnv, sh, arkenv };
}

/**
 * Set up ArkEnv in a new app, and check what a user would notice.
 */
async function setUpArkEnv(app, { cwd, appEnv, sh, arkenv }) {
	const {
		pm = "npm",
		variable = "DATABASE_URL",
		integer = '"string.integer"',
	} = app;

	// Building first also leaves build output around for `init` to trip over.
	expectSuccess(sh(`${pm} run build`));
	const sizeBefore = clientSize(app, cwd);

	if (app.init !== false) runInit(app, cwd, arkenv);
	const envFile = existsSync(join(cwd, "src/env.ts")) ? "src/env.ts" : "env.ts";
	const schema = readFileSync(join(cwd, envFile), "utf8");
	assert(schema.includes(variable), `${envFile} doesn't declare ${variable}`);
	assert(
		!/NEXT_(?!PUBLIC_)|TURBOPACK|NITRO_/.test(schema),
		"init read build output",
	);
	readEnvInPage(app, cwd, envFile);

	expectSuccess(sh(`${pm} run build`));
	const sizeAfter = clientSize(app, cwd);
	assert(
		sizeAfter <= sizeBefore + 100_000,
		`client JavaScript grew from ${sizeBefore} to ${sizeAfter} bytes`,
	);
	// A fresh clone doesn't have the generated Next.js folder.
	rmSync(join(cwd, ".arkenv"), { recursive: true, force: true });
	expectSuccess(arkenv("check --env-file .env"));
	expectSuccess(arkenv("check --env-file .env --verify-example"));
	if (app.start) await expectPage(app.start, cwd, appEnv);

	// The rest tests the libraries, and the other apps do that with the new ones.
	if (app.released) return;

	// An invalid secret has to stop both, without being printed.
	writeFileSync(
		join(cwd, envFile),
		schema.replace("arkenv({", `$&\n\tDB_PWD: ${integer},`),
	);
	appendFileSync(join(cwd, ".env"), `\nDB_PWD=${LEAK}\n`);
	expectInvalid(arkenv("check --env-file .env"));
	const rebuild = sh(`${pm} run build`);
	if (app.buildValidates === false) expectSuccess(rebuild);
	else expectInvalid(rebuild);
}

/**
 * Run `init`, which must not touch the wrong framework or lockfile.
 */
function runInit({ initArgs = "" }, cwd, arkenv) {
	const lockfilesBefore = lockfiles(cwd);
	const init = arkenv(`init --yes ${initArgs}`);
	expectSuccess(init);
	assert(
		!init.output.includes("config found - please add"),
		"init added a plugin for a framework that the app doesn't use",
	);
	const lockfilesAfter = lockfiles(cwd);
	assert(
		lockfilesAfter === lockfilesBefore,
		`init changed the lockfiles from "${lockfilesBefore}" to "${lockfilesAfter}"`,
	);
}

/**
 * Install a Node.js version, and return the environment that uses it.
 */
function useNode(version) {
	const dir = join(workDir, `node-${version}`);
	mkdirSync(dir);
	expectSuccess(runShell(`npm install --prefix . node@${version}`, dir));
	const nodeEnv = {
		PATH: `${join(dir, "node_modules/.bin")}${delimiter}${env.PATH}`,
	};
	const { output } = runShell("node --version", dir, nodeEnv);
	assert(output.startsWith(`v${version}.`), `Node.js ${version} isn't in use`);
	return nodeEnv;
}

/**
 * Import `env` in the app's main page, so the framework has to bundle it.
 */
function readEnvInPage(app, cwd, envFile) {
	const page = join(cwd, app.page);
	const source = readFileSync(page, "utf8");
	const path = relative(dirname(app.page), envFile).replaceAll("\\", "/");
	const module = `${path.startsWith(".") ? "" : "./"}${path.replace(/\.ts$/, app.importExtension ?? "")}`;
	const code = `import { env } from "${module}";\nconsole.log(Object.keys(env).length);\n`;
	writeFileSync(
		page,
		page.endsWith(".vue")
			? `<script setup lang="ts">\n${code}</script>\n${source}`
			: `${code}${source}`,
	);
}

function lockfiles(cwd) {
	return globSync("{package-lock.json,*.lock,*.lockb,*-lock.yaml}", { cwd })
		.sort()
		.join(", ");
}

function clientSize(app, cwd) {
	if (!app.clientJs) return 0;
	const files = globSync(app.clientJs, { cwd });
	assert(files.length > 0, `no files match ${app.clientJs}`);
	return files.reduce((sum, file) => sum + statSync(join(cwd, file)).size, 0);
}

/**
 * Start the built app and wait for its main page, which has to include `text`.
 */
async function expectPage(command, cwd, appEnv, text = "") {
	const appPort = await freePort();
	const server = spawn(command, {
		cwd,
		env: { ...env, ...appEnv, PORT: String(appPort) },
		shell: true,
		detached: true,
		stdio: "inherit",
	});
	try {
		let last = "no answer";
		for (let attempt = 0; attempt < 60; attempt++) {
			try {
				// Vite only listens on what `localhost` means, which can be IPv6.
				const response = await fetch(`http://localhost:${appPort}/`);
				const body = await response.text();
				if (response.ok && body.includes(text)) return;
				last = `status ${response.status}${response.ok ? ` without "${text}"` : ""}`;
			} catch {
				// Still starting.
			}
			await sleep(500);
		}
		throw new Error(`"${command}" didn't serve the page: ${last}`);
	} finally {
		// The shell and the server share a process group.
		if (server.exitCode === null) process.kill(-server.pid);
	}
}

async function startRegistry() {
	const config = join(workDir, "verdaccio.yaml");
	// No proxy for ArkEnv's own packages: only this build may be installed.
	writeFileSync(
		config,
		`storage: ${join(workDir, "storage")}
auth: { htpasswd: { file: ${join(workDir, "htpasswd")} } }
uplinks: { npmjs: { url: https://registry.npmjs.org/ } }
packages:
  "@arkenv/*": { access: $all, publish: $all }
  arkenv: { access: $all, publish: $all }
  "**": { access: $all, proxy: npmjs }
log: { type: stdout, level: error }
`,
	);
	mkdirSync(toolsDir);
	expectSuccess(
		runShell(
			"npm install --prefix . verdaccio@7.2.0 pnpm@12.31.0 @yarnpkg/cli-dist@4.19.0",
			toolsDir,
		),
	);
	const child = spawn(
		"verdaccio",
		["--config", config, "--listen", `127.0.0.1:${port}`],
		{ cwd: workDir, env, stdio: "inherit" },
	);
	for (let attempt = 0; attempt < 120; attempt++) {
		if (child.exitCode !== null) break;
		try {
			if ((await fetch(`${registry}-/ping`)).ok) return child;
		} catch {
			// Still starting.
		}
		await sleep(500);
	}
	child.kill();
	throw new Error("The local registry didn't start");
}

/** npm refuses to publish without a login, even to an open registry. */
async function logIn() {
	const user = { name: "test", password: "test-password" };
	const response = await fetch(`${registry}-/user/org.couchdb.user:test`, {
		method: "PUT",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(user),
	});
	assert(response.ok, `Couldn't log in: ${response.status}`);
	const { token } = await response.json();
	appendFileSync(
		env.NPM_CONFIG_USERCONFIG,
		`//127.0.0.1:${port}/:_authToken=${token}\n`,
	);
}

function publishPackages() {
	const snapshots = rewriteWorkspacePackageJsons(rootDir);
	try {
		const { command, argsPrefix } = resolveSystemNpmInvocation();
		for (const file of globSync("packages/*/package.json", { cwd: rootDir })) {
			const cwd = join(rootDir, dirname(file));
			if (JSON.parse(readFileSync(join(cwd, "package.json"), "utf8")).private) {
				continue;
			}
			const args = [
				"publish",
				"--ignore-scripts",
				"--tag=latest",
				`--registry=${registry}`,
			];
			const result = spawnSync(command, [...argsPrefix, ...args], {
				cwd,
				env,
				encoding: "utf8",
			});
			assert(result.status === 0, `Couldn't publish ${file}\n${result.stderr}`);
		}
	} finally {
		restorePackageJsonSnapshots(snapshots);
	}
}

function runShell(command, cwd, extraEnv = {}) {
	console.log(`\n$ ${command}`);
	const { status, stdout, stderr } = spawnSync(command, {
		cwd,
		env: { ...env, ...extraEnv },
		shell: true,
		encoding: "utf8",
		stdio: ["ignore", "pipe", "pipe"],
		maxBuffer: 1e8,
		timeout: 5 * 60_000,
	});
	const output = `${stdout}${stderr}`;
	console.log(output);
	return { command, status, output };
}

function expectSuccess({ command, status }) {
	assert(status === 0, `"${command}" exited with ${status}`);
}

function expectInvalid({ command, status, output }) {
	assert(status !== 0, `"${command}" accepted an invalid variable`);
	assert(output.includes("DB_PWD"), `"${command}" didn't name the variable`);
	assert(!output.includes(LEAK), `"${command}" printed a secret`);
}

function assert(condition, message) {
	if (!condition) throw new Error(message);
}

/** @returns {Promise<number>} */
function freePort() {
	return new Promise((resolve, reject) => {
		const server = createServer();
		server.on("error", reject);
		server.listen(0, "127.0.0.1", () => {
			const { port } = server.address();
			server.close(() => resolve(port));
		});
	});
}
