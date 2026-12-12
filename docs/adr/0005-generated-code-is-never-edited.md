# 0005 — Generated code is never edited and never checked

- **Status:** Accepted
- **Date:** 2026-12-12

## Context

Large parts of the test suite and one runtime file are generated from grammars: the conformance suite, the bug
regression parsers, the MySQL benchmark parsers, the rewriter fixtures and the XPath lexer. Their output churns with
every generator version, and it does not follow the repository's lint and strict-mode rules.

## Decision

- Generated output lives in folders named `generated` (and in `.antlr` scratch folders), is gitignored and is
  recreated by npm scripts (`generate-test-parsers`, `generate-runtime-tests`, `generate-xpath-lexer`).
- Type checking and ESLint exclude those folders, so a finding always points at hand-written code.
- Nobody edits generated files. A change goes into the grammar, the fixture or the template
  (`tests/fixtures/templates/`), followed by regeneration.
- One deliberate exception: `src/tree/xpath/XPathLexer.ts` is generated but checked in, directly beside its grammar,
  because the generated code imports the package name `antlr4ng` and has to sit inside the runtime sources. It is
  excluded from linting by name, and its canonical generation target (`src/tree/xpath/generated`) stays gitignored.

## Consequences

- CI regenerates everything from scratch (`npm ci`, both generator scripts, build, test), so a grammar change that
  breaks generation fails the build instead of hiding in stale output.
- Generated suites import the package name, which resolves to `dist/`: `npm run build` is required before testing.
- The generator versions (`antlr-ng`, `@mike-lischke/antlr-tgen`) are pinned dev dependencies. A version bump produces
  broad output churn that has to be reviewed as a whole, not chased file by file.

## Alternatives

- **Commit generated code.** Enormous diffs on every generator bump, and the generated files would have to satisfy the
  lint rules or be excluded one by one.
- **Generate at test time only.** That is what happens now; committing the output on top would only add drift.
