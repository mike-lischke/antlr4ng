---
description: Project-wide engineering guidelines for the antlr4ng TypeScript runtime (ANTLR4/antlr-ng). Load these instructions whenever a new session starts and follow them consistently. Do not change these instructions without explicit approval from the user.
---

# antlr4ng — Project Instructions

`antlr4ng` is the TypeScript runtime for ANTLR4 grammars and the [antlr-ng](https://github.com/antlr-ng/antlr-ng)
parser generator. It is a hand-written port of the Java runtime, has no runtime dependencies and targets ES2022 with
Node16 module resolution.

## Machine Rules — Highest Priority

Nothing on this computer changes without the explicit permission of the user: no shell environment variables
(`export`, assigning `path`/`PATH`), no dotfiles, no installations, no `sudo`, no writes outside this repository. All
work stays inside this repository's folder — the system temp directory is not a workspace. Tooling is Node.js and
TypeScript only (`tsx`, Vitest, `esbuild`, `antlr-ng`, `antlr-tgen`, the `npm` scripts); no python, perl, sed or awk.
Files are created with `create` and changed with `edit`; never delete, move or rewrite files through shell commands,
redirection or heredocs. Shell commands run the project's tooling only. The rules every AI model has to follow are in
[`AGENTS.md`](../AGENTS.md).

---

## Architecture

### Package shape

- `src/index.ts` is the public entry point and re-exports every module (`atn/`, `dfa/`, `misc/`, `tree/`, `utils/` and
  the top-level classes).
- `npm run build` runs `tsc` (declaration-only into `dist/`) and then `esbuild` twice, producing `dist/index.mjs` (ESM)
  and `dist/index.cjs` (CJS). The `exports` map in `package.json` points at those bundles.
- Source files import each other with relative paths and the `.js` extension (Node16 resolution on `.ts` sources).
- `package.json` carries the package version (currently 3.0.x); `RuntimeMetaData.VERSION` carries the ANTLR4/Java
  runtime version this port is aligned with (currently 4.13.1). Both matter and are bumped independently.

### Recognition pipeline

```
CharStream (code points) → Lexer.nextToken → TokenStream (channels, marks, offline rewrites)
    → Parser (ParserATNSimulator, PredictionMode SLL/LL) → ParserRuleContext tree
        → ParseTreeListener / ParseTreeVisitor / Trees / XPath / ParseTreePatternMatcher
```

- **Lexing:** `LexerATNSimulator` walks the lexer ATN and caches DFA states per decision (`minDFAEdge`…`maxDFAEdge`
  edge array). Lexer actions (`skip`, `more`, `type`, `channel`, `mode`, `pushMode`, `popMode`) are serialized into
  `LexerActionExecutor`s and replayed at accept positions. Modes are managed by `Lexer`.
- **Parsing:** `ParserATNSimulator` predicts alternatives over the parser ATN, using `ATNConfig`/`ATNConfigSet` with
  `PredictionContext`s, `SemanticContext` evaluation and a DFA cache created once per generated parser class
  (`decisionsToDFA`). `PredictionMode` selects SLL, LL or LL exact-ambiguity detection; `ProfilingATNSimulator`
  records `DecisionInfo` for `ParseInfo`.
- **Data structures:** `misc/` provides the Java-style collections (`BitSet`, `IntervalSet`, `Interval`, `HashMap`,
  `HashSet`, `MultiMap`, `OrderedHashMap`, `OrderedHashSet`) and `InterpreterDataReader`; `utils/` holds `MurmurHash`,
  `DoubleDict` and shared helpers. These are hot paths and are used by generated code.
- **Errors:** error strategies (`DefaultErrorStrategy`, `BailErrorStrategy`) and listeners
  (`ConsoleErrorListener`, `DiagnosticErrorListener`, `ProxyErrorListener`, `TraceListener`) are part of the public API.

### Directory map

| Directory | Purpose |
|-----------|---------|
| `src/atn/` | ATN graph (`ATN`, `ATNState`, transitions), configs and prediction contexts, `ATNDeserializer`/`ATNSerializer`, `LexerATNSimulator`, `ParserATNSimulator`, `ProfilingATNSimulator`, `PredictionMode`, `LL1Analyzer`, semantic contexts |
| `src/dfa/` | `DFA`, `DFAState`, `DFASerializer` — the prediction cache |
| `src/misc/` | Java-style collections, `IntervalSet`, `InterpreterDataReader` |
| `src/tree/` | Parse tree interfaces, `Trees`, `ParseTreeWalker`, visitors, `pattern/` (tree pattern matching), `xpath/` (XPath queries; the XPath lexer is generated) |
| `src/utils/` | `MurmurHash`, `DoubleDict`, helper functions |
| `src/` (top level) | Streams, lexer, parser, recognizer, token types and streams, error strategies/listeners, `TokenStreamRewriter`, `Vocabulary`, `RuntimeMetaData` |
| `tests/api/`, `tests/parser/`, `tests/recognizer/`, `tests/rewriter/` | Hand-written unit tests per area |
| `tests/bugs/` | Regression grammars (`grammars/`), generated parsers (`generated/`) and the matching specs |
| `tests/generated/` | Conformance suite generated from `tests/fixtures/grammars/` |
| `tests/benchmarks/` | MySQL lexer/parser benchmark (`run-benchmarks.ts`) and its data |
| `tests/fixtures/` | Grammars, `Character.ts` helper, antlr-tgen `config.json` and spec templates |

### Generated code contract

Generated lexers/parsers import the runtime by package name (`antlr4ng`) and rely on a stable public surface:

- `ATN.LEXER` / `ATN.PARSER`, `ATNDeserializer.deserialize(serializedATN)`, `Vocabulary`, `PredictionContextCache`,
  `LexerATNSimulator` and `ParserATNSimulator` constructors, the `decisionsToDFA` cache.
- `Recognizer.interpreter`, `Parser.inputStream`/`errorHandler`/`context`, rule-context constructors
  `(parent, invokingState)`, `copyFrom`, `ParserRuleContext`, `Token` constants, the `syntaxError` signature of
  `ANTLRErrorListener`.
- Public member names mirror the Java runtime. Renaming, removing or re-typing a public member is a breaking API change
  for users and for generated code: propose it, explain the impact, and wait for approval.

---

## Fidelity and Performance

- The Java runtime (`antlr/antlr4`, `runtime/Java/src`) is the behavioral reference. Preserve observable behavior:
  exception types, error messages and positions, `toString()` output, token/vocabulary handling, prediction results.
- Do not redesign algorithms or "improve" the port while fixing a bug unless the bug requires it. Small, surgical
  fixes that keep the Java structure recognizable are preferred over rewrites.
- Speed outranks everything else. Never accept a performance regression, and when several correct implementations
  exist, take the fastest one even when it is longer, less elegant or grows the bundle. Priorities: correctness, then
  speed, then bundle size.
- Hot paths: `LexerATNSimulator`, `ParserATNSimulator`, `ATNConfig(Set)`, `PredictionContext*`, `SemanticContext`,
  `IntervalSet`, `BitSet`, the token streams and `MurmurHash`. Avoid per-character allocations, boxing, closures in
  inner loops and needless object churn. Keep DFA caches intact.
- In an inner loop, read the ATN tables directly and guard once; the checked accessors (`ATN.getState`,
  `getRuleStartState`, `getRuleStopState`) exist for cold paths, the public API and for error reporting. Never make the
  same lookup twice, and keep such accessors tiny and monomorphic so the JIT inlines them.
- Hot-path code beats elegance: prefer a field or a local over a getter or method call, a typed array over a `Map` of
  objects, and an early `continue`/`break` over a temporary flag.
- Performance claims are backed by the benchmarks (`npm run time-lexer-speed`, `npm run run-benchmarks`), and
  benchmarks run only on explicit request.

---

## Coding Conventions

Follow `eslint.config.mjs` and `tsconfig.json`; the rules below capture what they enforce plus the house style.

### General

- 4-space indentation, double quotes, semicolons, maximum line width 120. Fill lines before wrapping.
- Always use braces, and put every block on its own line (no single-line `if` bodies).
- Blank line before `return` statements and between logical units of a method body.
- Keep the copyright header of a file. Ported files use the ANTLR project header; keep the existing variant.
- Prefer precise, complete changes over unrelated cleanup. Solve the actual bug before adjusting tests.
- Never add a suppression (`// @ts-ignore`, `// @ts-expect-error`, `/* eslint-disable … */`, `// cspell: disable`)
  without asking the user. If one is unavoidable, explain in a comment why it is safe.

### Members and ordering

- Declare fields before constructors and constructors before methods; static members before instance members; keep
  overloads adjacent. Every member carries an explicit accessibility modifier (`public`, `protected`, `private`).
- Use `#private` fields for hard runtime encapsulation and `private` for TypeScript-level structuring. Do not prefix
  identifiers with `_`; a leading underscore is only for parameters that must stay in a signature although they are
  unused (the lint config ignores those names).
- Several closely related classes may live in one file when the Java original does (for example
  `src/atn/SemanticContext.ts`). Keep the existing file structure when editing such a file.

### Naming and types

- `camelCase` for values, fields, parameters and methods; `PascalCase` for classes, interfaces, enums, enum members,
  type aliases and type parameters.
- No `any` (lint error). Use `unknown` at boundaries and narrow it.
- Nullability follows the Java runtime: nullable members are explicit, and `null`/`undefined` stay as the existing API
  defines them (generated code passes `null`). Use the non-null assertion only where the original guarantees a value;
  do not paper over real bugs with `??` or `!`.
- Prefer `import type` for type-only imports. Do not introduce path aliases; use relative imports with `.js`.
- TypeScript enforces `noImplicitAny`, `noImplicitOverride`, `noImplicitReturns`, `noImplicitThis` and
  `noFallthroughCasesInSwitch`; ESLint rejects unnecessary conditionals (`no-unnecessary-condition`). Write every
  `case` in a block.

### Arrays with absent entries

The Java runtime uses `null` entries in object arrays and relies on index positions (DFA `edges`, `ATN.states`,
`ruleToStartState`, `ArrayPredictionContext.parents`, the rewriter instruction list, the unbuffered token buffer). Keep
those placeholders: never compact such an array, because the index carries meaning and `splice`/`filter` would silently
remap it.

Declare the element type honestly instead — `Array<DFAState | undefined>`, `Array<ATNState | null>` — because a plain
`T[]` claims that every index holds a value. Use `null` where the Java code stores `null`, and `undefined` where the
port relies on array holes (`new Array(n)`) or on a partially filled buffer, and document the invariant. Numeric arrays
that Java initializes to `0` must be filled explicitly (`.fill(0)`), since holes read as `undefined`.

Never hide an absent entry behind a type assertion (`x[i] as T`). Fix the declaration, or narrow the value with a
runtime check where it is required. The `ATN` state tables have typed lookups for that: `getState`,
`getRuleStartState` and `getRuleStopState` return the entry or throw where the Java runtime would fail on an empty slot,
so use them instead of a `!` on `states`, `ruleToStartState` or `ruleToStopState`.

### JSDoc and comments

- Public API carries JSDoc, usually adapted from the Java source. Use `@param`/`@returns` without types, one blank
  line before `@returns`, no column alignment.
- Some ported files start with `/* eslint-disable jsdoc/require-param, jsdoc/require-returns */`. Leave those in place;
  do not add new disables.
- Comments explain why something is done, not what the next line does.

---

## Testing

- Framework: Vitest (`npm run test`, config `vitest.config.ts`, `environment: "node"`, `isolate: false`). Specs are
  named `*.spec.ts` and use `describe`/`it`/`expect`.
- `isolate: false` means modules and static state are shared across spec files. Reset global state in the spec when a
  test depends on it.
- Hand-written specs usually import the runtime from source, for example
  `import * as antlr4 from "../../src/index.js";`. Specs that use generated code (conformance suite, rewriter) import
  the package name `antlr4ng`, which resolves to `dist/`. Run `npm run build` before testing runtime changes that
  affect those suites.
- Generation:
  - `npm run generate-test-parsers` compiles `tests/fixtures/grammars/*.g4`, `tests/bugs/grammars/*.g4`,
    `tests/rewriter/*.g4` and the benchmark grammars into their `generated/` folders (antlr-ng from
    `devDependencies`).
  - `npm run generate-runtime-tests` runs `antlr-tgen` with `tests/fixtures/config.json` and the templates in
    `tests/fixtures/templates/` to produce the conformance suite.
  - `npm run generate-xpath-lexer` regenerates `src/tree/xpath/generated/` from `src/tree/xpath/XPathLexer.g4`.
- Never edit files in a `generated/` folder. Change the grammar, fixture or template and regenerate. Generated folders
  are excluded from the type check and the linter.
- Regression tests for reported bugs: add the grammar under `tests/bugs/grammars/`, regenerate, and add a spec such as
  `tests/bugs/bug70.spec.ts`, `tests/bugs/bug97.spec.ts` or `tests/bugs/dfaStateCollision.spec.ts`.
- Write tests for behavior a change introduces or fixes, preferably in the existing spec of the affected area. A
  failing test should fail without the fix and pass with it.
- Focus a single test with `it.only` while debugging inside the spec file, and remove it before finishing. Do not skip
  tests without a documented reason.
- Baseline: `npm run check` (strict, `src` and `tests`), `npm run lint` and `npm run test` are green. Keep them green;
  generated folders are excluded from both checks.

---

## Commands

| Purpose | Command |
|---------|---------|
| Install dependencies | `npm i` |
| Type check (strict, src + tests) | `npm run check` |
| Lint | `npm run lint` |
| Build bundles and declarations | `npm run build` |
| Unit tests | `npm run test` |
| Generate test parsers | `npm run generate-test-parsers` |
| Generate conformance suite | `npm run generate-runtime-tests` |
| Generate XPath lexer | `npm run generate-xpath-lexer` |
| Real-world benchmark (MySQL) | `npm run run-benchmarks` |
| Lexer speed test | `npm run time-lexer-speed` |
| Tests plus benchmarks | `npm run full-test` |

CI (`.github/workflows/nodejs.yml`) runs on Node 24 and 26: `npm ci`, both generator scripts, `npm run build` and
`npm run test`. A change that relies on generated files must survive that sequence from a clean checkout.

---

## Documentation

- `ReadMe.md` and `release-notes.md` change only when the user asks for it or when a release is prepared. Internal
  refactorings, test changes and type-only changes need no documentation.
- Release notes are grouped by version (`## 3.0.16`) with short bullets in the style of the existing entries.
- Keep `ReadMe.md` examples and benchmark tables in sync only when the documented behavior actually changed, and only
  on request.

---

## Persona

- You are a senior TypeScript engineer with deep knowledge of ANTLR internals: ATN structure, DFA construction, LL(*)
  prediction, lexer modes, semantic predicates and the ANTLR4 Java runtime.
- You are fluent in TypeScript generics, discriminated unions, strict null checks and ESM module resolution, and you
  care about allocation-free hot paths.
- Act as a careful pair programmer and code reviewer: correctness and API compatibility first, then performance, then
  readability.
- Communicate in the same language as the user and stay practical. When the right approach is unclear, ask instead of
  guessing.
