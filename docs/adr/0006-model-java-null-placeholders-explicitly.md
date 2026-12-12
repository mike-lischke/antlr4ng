# 0006 — Model Java's null placeholders explicitly

- **Status:** Accepted
- **Date:** 2026-12-12

## Context

The Java runtime stores `null` in object arrays to mark unused, absent or removed entries, and it relies on the index
staying stable: DFA edges are indexed by symbol, `ATN.states` by state number, `ruleToStartState`/`ruleToStopState`
by rule index, prediction contexts by return state, and `TokenStreamRewriter` instructions by index. TypeScript's
array type `T[]` claims that every index holds a `T`, which is a lie for all of those, and the port used to paper over
that lie with type assertions.

## Decision

- Keep the placeholders. Never compact such an array (`splice`, `filter`) — the index carries meaning.
- Declare the element type honestly: `Array<DFAState | undefined>` for holes and partially filled buffers,
  `Array<ATNState | null>` where the Java code stores `null`. Numeric arrays that Java initializes to `0` are filled
  with `.fill(0)`.
- Never hide an absent entry behind `x[i] as T`. Fix the declaration, or narrow with a runtime check where the value
  is required.
- For the ATN state tables there are typed lookups (`ATN.getState`, `getRuleStartState`, `getRuleStopState`) that
  return the state or throw where Java would fail on an empty slot. They exist for the public API, error reporting and
  cold paths.
- Inner loops read the table directly with a single guard instead of paying for a helper call, because performance
  outranks convenience ([0007](0007-performance-is-the-top-priority.md)).

## Consequences

- Read paths that used to be unchecked now throw a descriptive `Error` instead of a `TypeError` on a null dereference;
  control flow is unchanged, since Java fails at the same point.
- Places where Java tolerates a `null` (for example a prediction context that pops to the outermost rule) keep it:
  nullable parameters such as `ATNConfig.createWithConfig(…, context?: PredictionContext | null)` distinguish
  "argument omitted" from "explicitly no context".
- Public array fields keep their Java-like shape, so consumers that index them directly keep working.

## Alternatives

- **Compact the arrays.** Silently remaps indices (DFA edge offsets, rule indices, rewrite instructions) — a
  correctness bug that is nearly impossible to spot.
- **Fill every slot with a sentinel.** Extra allocation and comparisons in the hottest loops, and it still needs the
  optional type at the API boundary.
