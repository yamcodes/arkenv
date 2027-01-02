---
"@arkenv/fumadocs-ui": patch
---

#### Fix conflicting Tailwind CSS 4.3 classes in `className`

When two classes conflict, components now keep the last one for utilities that are new in Tailwind CSS 4.3 too. For example, `scrollbar-thin scrollbar-none` is now merged into `scrollbar-none`. Both classes used to stay.
