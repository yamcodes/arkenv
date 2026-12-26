---
"@arkenv/agent-plugin": patch
---

#### Match the plugin version to the package version

The plugin manifests now carry the released package version instead of `0.0.0`, so coding agents can detect new versions and update an installed ArkEnv plugin.
