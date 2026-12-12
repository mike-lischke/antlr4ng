---
name: grammar-change
description: >-
  Use when: the user changed or added an ANTLR grammar, says "I changed the
  grammar", "regenerate the parsers", "regenerate the test suite", or after
  editing any file matching *.g4 or tests/fixtures/templates/. Regenerates the
  parsers and conformance tests that depend on the grammar, then rebuilds and
  verifies.
---

# Grammar Change Checklist

The parsers and conformance specs in this repository are generated, not committed. After a grammar change they must be
regenerated, and the runtime must be rebuilt before the generated suites can see it.

## 1. Locate the affected grammar

| Grammar location | Generator | Output |
|---|---|---|
| `tests/fixtures/grammars/*.g4` | `npm run generate-test-parsers` | `tests/generated/` |
| `tests/bugs/grammars/*.g4` | `npm run generate-test-parsers` | `tests/bugs/generated/` |
| `tests/benchmarks/*.g4` (MySQLLexer, MySQLParser) | `npm run generate-test-parsers` | `tests/benchmarks/generated/` |
| `tests/rewriter/*.g4` (abc, calc) | `npm run generate-test-parsers` | `tests/rewriter/generated/` |
| `src/tree/xpath/XPathLexer.g4` | `npm run generate-xpath-lexer` | `src/tree/xpath/generated/` |

The conformance specs themselves come from `tests/fixtures/config.json` plus the templates in
`tests/fixtures/templates/`. If a template or the config changed, run `npm run generate-runtime-tests` as well.

## 2. Regenerate

- Run only the generator that matches the changed file; do not run all of them.
- Regeneration writes into folders named `generated`, which are gitignored. Report to the user which folders were
  recreated.
- The generators are pinned dev dependencies (`antlr-ng`, `@mike-lischke/antlr-tgen`). If the version changed recently,
  expect broad output churn; mention that instead of chasing it.

## 3. Build and verify

- `npm run build` — generated code imports `antlr4ng`, which resolves to `dist/`.
- `npm run test` — the whole suite; a grammar change can move expected outputs of the conformance specs.
- `npm run check` — the strict type check of `src/` and `tests/`; generated folders are excluded from it.
- `npm run lint` — ESLint over `src/` and `tests/`, also excluding generated folders.

## 4. Judge changed expectations carefully

- A conformance spec failing after a grammar change is either a real regression or a legitimate expectation change.
  Decide explicitly and explain the decision to the user.
- Never edit files under a `generated/` folder to make a test pass. Fix the grammar, the template or the runtime.

## 5. New tests

- A new grammar normally needs a spec. For bug regressions, add the grammar under `tests/bugs/grammars/` and a
  `tests/bugs/<bug>.spec.ts`.
- For conformance coverage, the generated suite already provides the spec — extend the fixture grammar only.

## 6. Report

Tell the user:
- Which grammars changed and which folders were regenerated.
- The build and test results.
- Any expectations that changed and why.
- That generated folders are not committed, so CI regenerates them (`npm ci`, both generator scripts, `npm run build`,
  `npm run test`).
