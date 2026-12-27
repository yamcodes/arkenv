---
"arkenv": patch
---

#### Fix builds after `arkenv init` with a Vercel or Netlify preset

`arkenv init --preset vercel` wrote an empty `VERCEL_ENV` to `.env`, and `--preset netlify` an empty `CONTEXT`. The generated schema rejects empty values there, so Vite and Rsbuild builds failed. The env files now have the value each host uses for local development:

```dotenv
VERCEL_ENV=development
```

The Netlify preset also accepts `dev`, the value `CONTEXT` has in local development.
