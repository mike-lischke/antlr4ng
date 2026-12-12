# 0004 — Strict TypeScript with fully green gates

- **Status:** Accepted
- **Date:** 2026-12-12

## Context

The port was written over years with `strict` disabled, which left thousands of places where `null`/`undefined` were
passed around unchecked, plus a long list of pre-existing ESLint findings. Both were treated as a baseline: nobody
could tell a new finding from an old one, so nobody fixed either.

## Decision

- `strict` (plus `noUncheckedSideEffectImports`-style extras where they apply) is on for *both* projects, `src` and
  `tests`.
- `npm run check` (TypeScript 7, both projects), `npm run lint` (ESLint over `src` and `tests`) and `npm run test` are
  green at every commit.
- Findings are fixed in the code. Rules are never weakened, disabled or extended by ignore patterns to make a gate
  pass; if a rule is genuinely wrong for the codebase, that is its own discussion. The only exemptions are generated
  folders (see [0005](0005-generated-code-is-never-edited.md)).
- Type assertions are replaced by runtime narrowing (`instanceof`, explicit guards) instead of being silenced with
  `any`, `@ts-ignore` or `!`.

## Consequences

- Every finding in a diff comes from the change itself, which makes reviews and agent runs predictable.
- The strict pass surfaced real defects (uninitialized fields, wrong `null` handling, unsafe casts in the ATN
  deserializer) instead of only noise.
- A few checks that TypeScript's control flow analysis cannot see through needed structural changes rather than
  assertions, for example `Lexer.resetToken()` or honest optional element types.
- The gates are cheap enough to run on every change because the native compiler is fast
  ([0003](0003-typescript-7-side-by-side.md)), which is what makes this rule practical.

## Alternatives

- **Keep the baseline findings and only check changed files.** No signal: an old finding and a new one are
  indistinguishable, and the "do not make it worse" rule is unenforceable.
- **Relax individual rules (`no-unnecessary-condition`, `no-unsafe-*`).** Those are exactly the rules that catch the
  port's recurring problem — a type that claims more than the runtime guarantees.
