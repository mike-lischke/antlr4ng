# 0001 — Port the Java runtime by hand

- **Status:** Accepted
- **Date:** 2026-12-12

## Context

`antlr4ng` is the TypeScript runtime for ANTLR4 grammars and the antlr-ng generator. The reference implementation is
the Java runtime (`antlr/antlr4`, `runtime/Java/src`), and generated parsers as well as users expect the same
behavior: prediction results, exception types and messages, `toString()` output, token and vocabulary semantics.

An automatically transpiled runtime was not an option: the Java runtime uses language features and data structures
that do not exist in TypeScript (char arrays, `int` overflow semantics, identity-based caches), and the generated
parsers call the runtime from both TypeScript and JavaScript.

## Decision

Port the runtime by hand, class by class, and keep the Java structure recognizable. The Java runtime is the behavioral
reference for every change: reproduce its observable behavior instead of "improving" it, and prefer small, surgical
changes over rewrites.

Where TypeScript cannot express a Java concept directly, model it explicitly and document the difference in the code
(see [0006](0006-model-java-null-placeholders-explicitly.md)).

## Consequences

- A behavioral difference is a bug, not design freedom. Reviews compare against the Java source and against the
  conformance suite that is generated from the Java test grammars.
- The port stays readable for anyone who knows the Java runtime, which keeps upstream changes cheap to follow.
- TypeScript idioms are used where they do not change behavior (for example readonly fields instead of literal
  getters).

## Alternatives

- **Transpile the Java runtime.** Would not produce idiomatic, type-safe TypeScript and breaks on `int` arithmetic,
  char arrays and Java collections.
- **Rewrite the algorithms with a TypeScript-first design.** Faster to write in places, but risks silent behavioral
  differences for generated parsers and for users migrating from other runtimes.
