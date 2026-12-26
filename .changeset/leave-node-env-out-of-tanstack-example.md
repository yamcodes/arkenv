---
"@arkenv/tanstack-addon": patch
---

#### Leave `NODE_ENV` out of `.env.example`

The add-on no longer adds `NODE_ENV=development` to `.env.example`. Copied to `.env`, that value made Vite production builds ship the development version of React.
