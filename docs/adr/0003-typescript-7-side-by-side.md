# 0003 — Run TypeScript 7 side by side with the 6.x API

- **Status:** Accepted
- **Date:** 2026-12-12

## Context

TypeScript 7 ships a native compiler (`tsgo`) that type checks and emits dramatically faster, but the tooling
ecosystem — most notably `typescript-eslint` — still consumes the TypeScript API of the 6.x line. The repository wants
the fast compiler for its gates without breaking the linter.

## Decision

Install both compilers as dev dependencies:

```jsonc
"typescript": "6.x",                       // API for typescript-eslint and editors
"typescript-native": "npm:typescript@7",   // the tsc used by the npm scripts
```

The scripts call the native compiler explicitly (`tsc:native`), and `check` runs it for both projects
(`tsconfig.json` and `tests/tsconfig.json`).

## Consequences

- `npm run check` and `npm run build` use TypeScript 7 and are fast enough to run before every commit.
- `npx tsc --version` reports the 6.x compiler, because that is the `typescript` package. The native one is reached
  through `typescript-native`; `npm run tsc:native -- --version` is the reliable check.
- Defaults that TypeScript's smaller majors introduced (explicit `types`, `rootDir`, `target`, `module`) are spelled
  out in the tsconfig files, so both compilers see the identical configuration.
- The alias is upgraded deliberately: bumping one compiler without the other is a two-line change, not an accident of
  `npm update`.

## Alternatives

- **Plain `typescript@7`.** Breaks the linter, which needs the TypeScript <7 API.
- **Stay on TypeScript 6 and accept slower checks.** The gates are meant to be run often; the native compiler is what
  makes that practical.
