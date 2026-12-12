# 0002 — Bundle with esbuild, emit declarations with tsc

- **Status:** Accepted
- **Date:** 2026-12-12

## Context

The package has to be consumable from ESM and CommonJS projects, must work without any runtime dependency, and sits on
the hot path of every parser built with it. Two tools are available: `tsc` (type checking, declaration emit) and
`esbuild` (bundling, transpiling).

## Decision

- `tsc` runs with `emitDeclarationOnly: true` and produces only the `.d.ts` files.
- `esbuild` produces `dist/index.mjs` (ESM) and `dist/index.cjs` (CJS) from `src/index.js` with
  `--target=esnext --keep-names`.
- `package.json` exposes these artifacts through `exports` (`types`, `require`, `import`) and declares no
  `dependencies`.

## Consequences

- The code that actually executes is the esbuild output. Its target is `esnext`, so nothing is downleveled and the
  emitted JavaScript stays close to the TypeScript source. Class field semantics follow `tsconfig.json`
  (`target: ES2022`), which esbuild reads.
- The TypeScript version influences type checking and declaration emit only. A TypeScript upgrade alone cannot change
  runtime performance — worth remembering when benchmark numbers move (see [0007](0007-performance-is-the-top-priority.md)).
- Benchmarks and generated tests import the package name `antlr4ng`, which resolves to `dist/`. `npm run build` is
  therefore a prerequisite for running them.
- Two bundles duplicate the runtime when a project mixes ESM and CJS consumers. That is accepted, because both module
  systems stay free of interop shims.

## Alternatives

- **Ship `tsc` output (ESM only).** Rules out CommonJS consumers and produces one file per module.
- **Bundle with a different bundler.** esbuild is already a dev dependency, is fast, and supports the `esnext` target
  without configuration.
- **Downlevel to an older target.** Costs performance and changes class field semantics; the supported Node.js
  versions do not need it.
