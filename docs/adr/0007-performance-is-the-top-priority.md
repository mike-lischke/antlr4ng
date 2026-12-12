# 0007 — Performance is the top priority

- **Status:** Accepted
- **Date:** 2026-12-12

## Context

This runtime sits on the hot path of every lexer and parser built with it. For generated parsers, the runtime's
prediction engine dominates the execution time of the whole application, so a few percent here are worth more than
elegance, API symmetry or bundle size.

## Decision

Order of priorities: **correctness, then speed, then bundle size.**

- Never accept a performance regression. When several implementations are correct, take the fastest one — even if it
  is longer, less elegant or makes the bundle bigger.
- Hot paths are `LexerATNSimulator`, `ParserATNSimulator`, `ATNConfig(Set)`, `PredictionContext*`, `SemanticContext`,
  `IntervalSet`, `BitSet`, the token streams and `MurmurHash`. Keep them free of allocations, boxing, closures and
  repeated lookups, prefer fields and direct array access over getters and helper calls, and never break the DFA
  caches.
- Extra checks and accessors belong at the API boundary and in cold paths (setup, deserialization, error handling).
- Performance claims are backed by `npm run time-lexer-speed` or `npm run run-benchmarks`. Numbers from different
  machines or Node.js versions are not comparable; comparisons are always made on the same machine with the same
  build, and the environment (CPU, Node.js version, runtime version) is recorded with the result.
- Note that the TypeScript version has no runtime effect here: `tsc` emits declarations only, the executed code is the
  esbuild bundle ([0002](0002-esbuild-bundles-typescript-emits-declarations.md)).

## Consequences

- Refactorings that touch the prediction engine are accompanied by a before/after benchmark on the same machine.
- Some code is intentionally less abstract than it could be (direct table access in `closure`, primitive constructor
  arguments instead of object literals).
- Correctness still wins: a faster variant that changes prediction results or error behavior is rejected, and
  potential errors surface as explicit checks rather than as unchecked assumptions.

## Alternatives

- **Optimize later, design for beauty first.** The hot paths are hard to change once generated parsers depend on their
  shape, and "later" never comes with a measurable baseline.
- **Rely on bundlers or the JIT to fix hot-path cost.** They cannot remove allocations or redundant lookups inside a
  loop.
