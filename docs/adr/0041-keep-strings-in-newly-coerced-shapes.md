# ADR 0041: Keep strings that the schema already accepts

## Status

Accepted

## Context

Pre-coercion ([ADR 0002](./0002-coercion-schema-transformer.md)) converts a value as soon as one branch of its schema asks for a number or a boolean. So `"1"` becomes `1` for ArkType's `string | number`.

Records, nullable values and ArkType tuples weren't coerced at all, so `{"a":"1"}` stayed a string and failed ([#2436](https://github.com/yamcodes/arkenv/issues/2436)). Coercing them the same way would change values that are valid today. Zod writes `z.union([z.string(), z.number()])` as `"type": ["string", "number"]`, the same form as a nullable number, and it returns `"1"` today. A string next to a record, or next to a number in the undeclared keys of an object, has the same problem.

Options:

1. Convert whenever any branch asks for it, everywhere. Consistent, but changes valid values in a patch release.
2. Validate first, and coerce these shapes only if that fails. Safe, but every schema's transforms can run twice.
3. In these shapes, keep a string if the schema could accept it.

## Decision

We chose option 3. In undeclared keys of an object, `prefixItems` of a tuple, types written as a list, and objects with no declared keys, a string stays as it is when any schema for that value accepts strings. A literal such as `"auto"` counts only if coercion would change that literal. A schema that doesn't say what it accepts counts as accepting strings.

Every other shape is coerced as before.

## Consequences

- A variable that is valid today keeps its value, except in unions that mix these shapes with a list or with `unknown`. JSON text is now parsed into a record that comes before the list, instead of being split into a list of its pieces. A nullable number that comes before a list now gets `"1"` as `1`, as a plain number there already did.
- `string | number` gives different results by shape: `1` for an ArkType variable, `"1"` for a Zod 4 variable or a key in a record. Making them the same is a breaking change.
- Coercion walks the schema and the value together, because these rules depend on all the schemas of a value.
