<p align="center">
  <a href="https://github.com/yamcodes/arkenv/blob/main/apps/www/public/assets/icon-v1.svg"><img alt="ArkEnv Logo" src="https://arkenv.js.org/assets/icon-v1.svg" width="160px" align="center"/></a>
  <h1 align="center">ArkEnv</h1>
  <p align="center">
    Typesafe environment variables with ArkType, Zod, or Valibot.
  </p>
</p>
<br/>

<p align="center">
  <!-- Badge image: tests-badge.yml, no ?branch= (follows the default branch). Link: test.yml on main. -->
  <a href="https://github.com/yamcodes/arkenv/actions/workflows/test.yml?query=branch%3Amain"><img alt="Test Status" src="https://github.com/yamcodes/arkenv/actions/workflows/tests-badge.yml/badge.svg"></a>
  <a href="https://arktype.io/docs/ecosystem#arkenv"><img alt="ArkType Ecosystem" src="https://custom-icon-badges.demolab.com/badge/ArkType%20Ecosystem-0d1526?logo=arktype2&logoColor=e9eef9"></a>
  <a href="https://pullfrog.com"><img alt="Pullfrog" src="https://custom-icon-badges.demolab.com/badge/Reviewed%20by%20Pullfrog-2f4032?logo=pullfrog-white"></a>
  <a href="https://github.com/yamcodes/arkenv/blob/main/LICENSE"><img alt="License" src="https://img.shields.io/github/license/yamcodes/arkenv?"></a>
  <a href="https://github.com/yamcodes/arkenv/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/yamcodes/arkenv"></a>
</p>

<div align="center">
  <a href="https://arkenv.js.org/docs">Docs</a>
  <span>&nbsp;&nbsp;•&nbsp;&nbsp;</span>
  <a href="https://x.com/_yamcodes">𝕏</a>
  <span>&nbsp;&nbsp;•&nbsp;&nbsp;</span>
  <a href="https://stackblitz.com/github/yamcodes/arkenv/tree/main/examples/stackblitz?file=index.ts">StackBlitz</a>
  <br />
</div>

<br/>
<br/>

### [Read the docs →](https://arkenv.js.org/docs/getting-started)

<br/>
<br/>

## What is ArkEnv?

Define your environment variables with a schema. ArkEnv gives you a strongly typed, validated `env` object you can use everywhere.

<details open>
<summary>ArkType</summary>

```ts
import arkenv from "@arkenv/core";

export const env = arkenv({
  DATABASE_URL: "string.url",
  PORT: "0 <= number.integer <= 65535 = 3000",
  CI: "boolean = false",
});
```

</details>

<details>
<summary>Zod</summary>

```ts
import arkenv from "@arkenv/standard";
import * as z from "zod";

export const env = arkenv({
  DATABASE_URL: z.url(),
  PORT: z.int().min(0).max(65535).default(3000),
  CI: z.boolean().default(false),
});
```

</details>

<details>
<summary>Valibot</summary>

```ts
import arkenv from "@arkenv/standard/valibot";
import * as v from "valibot";

export const env = arkenv({
  DATABASE_URL: v.pipe(v.string(), v.url()),
  PORT: v.optional(
    v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(65535)),
    3000,
  ),
  CI: v.optional(v.boolean(), false),
});
```

</details>

<br/>

| ArkEnv | Instead of |
| --- | --- |
| Your existing TypeScript validator | A custom `.env.schema` DSL |
| `arkenv({ ... })` | A hand-rolled wrapper around Zod |
| One typed `env` object | Casting `process.env` |

<br/>

## Features

- Zero runtime dependencies
- Works in Node.js and all modern browsers
- Tiny: under 3 kB core bundle (minified and [brotlied](https://developer.mozilla.org/en-US/docs/Glossary/Brotli_compression))
- Use your existing TypeScript validator
- No boilerplate
- Automatic coercion
- Fail-fast startup errors with redacted values
- One `env` object: [Next.js](https://arkenv.js.org/docs/frameworks/nextjs), [Nuxt](https://arkenv.js.org/docs/frameworks/nuxt), [Vite](https://arkenv.js.org/docs/frameworks/vite), [TanStack Start](https://arkenv.js.org/docs/frameworks/tanstack-start), [Solid](https://github.com/yamcodes/arkenv/tree/main/examples/with-solid), and [Bun](https://arkenv.js.org/docs/frameworks/bun)

<br/>

## Getting started

```sh
npx arkenv init
```

The CLI walks you through setup for an existing project, or starts a new one from an example.

<br/>

## Supporting ArkEnv

If you love ArkEnv, you can support the project by **starring it on GitHub**!

You are also welcome to [contribute to the project](https://github.com/yamcodes/arkenv/blob/main/docs/CONTRIBUTING.md) and join the wonderful people who have contributed:

<!-- ALL-CONTRIBUTORS-LIST:START - Do not remove or modify this section -->
<!-- prettier-ignore-start -->
<!-- markdownlint-disable -->
<table>
  <tbody>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://yam.codes"><img src="https://avatars.githubusercontent.com/u/2014360?v=4&size=100" width="100px" height="100px" alt="Yam C Borodetsky"/><br /><sub><b>Yam C Borodetsky</b></sub></a><br /><a href="https://github.com/yamcodes/arkenv/commits?author=yamcodes" title="Code">💻</a> <a href="#question-yamcodes" title="Answering Questions">💬</a> <a href="#ideas-yamcodes" title="Ideas, Planning, & Feedback">🤔</a> <a href="#design-yamcodes" title="Design">🎨</a> <a href="https://github.com/yamcodes/arkenv/commits?author=yamcodes" title="Documentation">📖</a> <a href="https://github.com/yamcodes/arkenv/issues?q=author%3Ayamcodes" title="Bug reports">🐛</a> <a href="#example-yamcodes" title="Examples">💡</a> <a href="#infra-yamcodes" title="Infrastructure (Hosting, Build-Tools, etc)">🚇</a> <a href="#plugin-yamcodes" title="Plugin/utility libraries">🔌</a> <a href="#tool-yamcodes" title="Tools">🔧</a> <a href="https://github.com/yamcodes/arkenv/commits?author=yamcodes" title="Tests">⚠️</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/aruaycodes"><img src="https://avatars.githubusercontent.com/u/57131628?v=4&size=100" width="100px" height="100px" alt="Aruay Berdikulova"/><br /><sub><b>Aruay Berdikulova</b></sub></a><br /><a href="https://github.com/yamcodes/arkenv/commits?author=aruaycodes" title="Code">💻</a> <a href="#ideas-aruaycodes" title="Ideas, Planning, & Feedback">🤔</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://arktype.io"><img src="https://avatars.githubusercontent.com/u/10645823?v=4&size=100" width="100px" height="100px" alt="David Blass"/><br /><sub><b>David Blass</b></sub></a><br /><a href="#ideas-ssalbdivad" title="Ideas, Planning, & Feedback">🤔</a> <a href="#mentoring-ssalbdivad" title="Mentoring">🧑‍🏫</a> <a href="#question-ssalbdivad" title="Answering Questions">💬</a> <a href="https://github.com/yamcodes/arkenv/commits?author=ssalbdivad" title="Code">💻</a> <a href="https://github.com/yamcodes/arkenv/commits?author=ssalbdivad" title="Tests">⚠️</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/danciudev"><img src="https://avatars.githubusercontent.com/u/44430251?v=4&size=100" width="100px" height="100px" alt="Andrei Danciu"/><br /><sub><b>Andrei Danciu</b></sub></a><br /><a href="#plugin-danciudev" title="Plugin/utility libraries">🔌</a> <a href="https://github.com/yamcodes/arkenv/commits?author=danciudev" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://joakim.beng.se"><img src="https://avatars.githubusercontent.com/u/1427383?v=4&size=100" width="100px" height="100px" alt="Joakim Carlstein"/><br /><sub><b>Joakim Carlstein</b></sub></a><br /><a href="https://github.com/yamcodes/arkenv/commits?author=joakimbeng" title="Code">💻</a> <a href="#plugin-joakimbeng" title="Plugin/utility libraries">🔌</a> <a href="https://github.com/yamcodes/arkenv/commits?author=joakimbeng" title="Documentation">📖</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://fresh-accordion-06a.notion.site/Jiayi-Du-1817075e92978076b95cf9d90fb5eceb"><img src="https://avatars.githubusercontent.com/u/166608075?v=4&size=100" width="100px" height="100px" alt="RoomWithOutRoof"/><br /><sub><b>RoomWithOutRoof</b></sub></a><br /><a href="https://github.com/yamcodes/arkenv/commits?author=Jah-yee" title="Documentation">📖</a> <a href="#tool-Jah-yee" title="Tools">🔧</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://abhimanyutiwaribot.vercel.app"><img src="https://avatars.githubusercontent.com/u/181746977?v=4&size=100" width="100px" height="100px" alt="Abhimanyu Tiwari"/><br /><sub><b>Abhimanyu Tiwari</b></sub></a><br /><a href="https://github.com/yamcodes/arkenv/commits?author=abhimanyutiwaribot" title="Code">💻</a> <a href="https://github.com/yamcodes/arkenv/commits?author=abhimanyutiwaribot" title="Documentation">📖</a> <a href="#example-abhimanyutiwaribot" title="Examples">💡</a> <a href="https://github.com/yamcodes/arkenv/commits?author=abhimanyutiwaribot" title="Tests">⚠️</a> <a href="#tool-abhimanyutiwaribot" title="Tools">🔧</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/satuo761156030-afk"><img src="https://avatars.githubusercontent.com/u/337794197?v=4&size=100" width="100px" height="100px" alt="satuo"/><br /><sub><b>satuo</b></sub></a><br /><a href="https://github.com/yamcodes/arkenv/commits?author=satuo761156030-afk" title="Code">💻</a> <a href="https://github.com/yamcodes/arkenv/commits?author=satuo761156030-afk" title="Tests">⚠️</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://akzarma.github.io"><img src="https://avatars.githubusercontent.com/u/25038017?v=4&size=100" width="100px" height="100px" alt="Akshay Kumar Sharma"/><br /><sub><b>Akshay Kumar Sharma</b></sub></a><br /><a href="https://github.com/yamcodes/arkenv/commits?author=akzarma" title="Code">💻</a> <a href="https://github.com/yamcodes/arkenv/commits?author=akzarma" title="Tests">⚠️</a></td>
      <td align="center" valign="top" width="14.28%"><a href="http://lerp.life"><img src="https://avatars.githubusercontent.com/u/59947855?v=4&size=100" width="100px" height="100px" alt="Lerp"/><br /><sub><b>Lerp</b></sub></a><br /><a href="https://github.com/yamcodes/arkenv/commits?author=AdminQAq678" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/AzazelSensei"><img src="https://avatars.githubusercontent.com/u/89297042?v=4&size=100" width="100px" height="100px" alt="Abdullah"/><br /><sub><b>Abdullah</b></sub></a><br /><a href="https://github.com/yamcodes/arkenv/commits?author=AzazelSensei" title="Code">💻</a> <a href="https://github.com/yamcodes/arkenv/commits?author=AzazelSensei" title="Tests">⚠️</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/6londe"><img src="https://avatars.githubusercontent.com/u/11345397?v=4&size=100" width="100px" height="100px" alt="Leo"/><br /><sub><b>Leo</b></sub></a><br /><a href="https://github.com/yamcodes/arkenv/commits?author=6londe" title="Code">💻</a> <a href="https://github.com/yamcodes/arkenv/commits?author=6londe" title="Tests">⚠️</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://loaff123.github.io/"><img src="https://avatars.githubusercontent.com/u/133622825?v=4&size=100" width="100px" height="100px" alt="Siyan Zhao"/><br /><sub><b>Siyan Zhao</b></sub></a><br /><a href="https://github.com/yamcodes/arkenv/commits?author=loaff123" title="Code">💻</a> <a href="https://github.com/yamcodes/arkenv/commits?author=loaff123" title="Tests">⚠️</a></td>
    </tr>
  </tbody>
</table>

<!-- markdownlint-restore -->
<!-- prettier-ignore-end -->

<!-- ALL-CONTRIBUTORS-LIST:END -->

We [acknowledge](https://github.com/yamcodes/arkenv/blob/main/docs/ACKNOWLEDGEMENTS.md) the various projects and people that inspired ArkEnv.
