---
name: fix-all
description: >-
  Use when: the user says "fix all errors", "make everything green", "run all
  checks", "fix everything", or "green build". Runs the project pipeline — type
  check, build, lint of touched files, unit tests — fixing errors at each stage
  before moving to the next.
---

# Fix All — Project Pipeline

Run the stages in order. Do not move on until the current stage is green. Fix the cause; do not hide problems behind
suppressions, disabled rules or skipped tests.

## Stage 1: TypeScript (`npx tsc --noEmit`)

- Type-checks `src/` with `tsconfig.json`. Collect all errors and fix them.
- Common causes: missing `.js` extension in relative imports, `import type` missing for type-only imports, nullable
  members accessed without a check, wrong generic parameters, unused imports.
- Do not "fix" errors by widening types to `any` or by adding `@ts-ignore`. If a suppression seems necessary, stop and
  ask the user.
- Re-run until zero errors.

## Stage 2: Build (`npm run build`)

- Runs `tsc` (declarations) and `esbuild` (ESM/CJS bundles). Fix any failure here before testing.
- The build is required for later stages: generated conformance specs import the package name `antlr4ng`, which
  resolves to `dist/`.

## Stage 3: Lint (`npx eslint <changed files>`)

- ESLint has pre-existing findings across the ported code — never run `--fix` on the whole repository and never fix
  unrelated files.
- Lint the files you touched and add no new findings. Respect `eslint.config.mjs`: 120 columns, double quotes,
  4-space indent, braces on every block, member ordering, explicit accessibility.
- Re-run until your files are clean.

## Stage 4: Unit tests (`npm run test`)

- Run the whole suite (370+ spec files, a few seconds). Fix failures one at a time.
- If a test fails because of a genuine behavior change, decide explicitly whether the runtime or the expectation is
  wrong; fix the runtime when it is a bug and update the expectation only when the new behavior is correct.
- Use `it.only` inside the affected spec while debugging, then remove it.
- Remember `isolate: false`: modules and static state are shared between spec files, so a new failure elsewhere in the
  suite may be state leakage from your change.
- Re-run until all tests pass and nothing is skipped without a documented reason.

## Final report

Report:
- What was broken per stage and what you changed.
- Any files that needed non-obvious changes, with the reason.
- Anything you could not fix, and why.

Do not run the benchmarks (`npm run run-benchmarks`, `npm run time-lexer-speed`), the generator scripts or
`npm run full-test` as part of this skill. Ask the user first; they are expensive or regenerate tracked expectations.
