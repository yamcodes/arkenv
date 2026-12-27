---
"@arkenv/core": patch
---

#### Correct the bundle size claim in the README

The README said the core bundle is under 3 kB gzipped. The limit is measured with Brotli, so it now says "minified and brotlied". The bundle itself did not change.
