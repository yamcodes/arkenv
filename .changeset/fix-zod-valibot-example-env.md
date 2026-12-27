---
"arkenv": patch
---

#### Fix the first run of the Zod and Valibot examples

New projects from `arkenv init --example with-zod` and `--example with-valibot` failed the first time they ran, because the generated `.env` file left out required variables. The file now includes them.
