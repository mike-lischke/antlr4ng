# Rules for All AI Agents

These rules apply to every AI model or automation working in this repository, independent of the tool. Read them before
the first command.

## The machine belongs to its owner

- Work exclusively inside this repository's folder. Every file an agent reads, creates, changes or deletes lives there —
  temporary files, backups and scratch data included. Paths outside the repository, the system temp directory among them,
  need the user's explicit permission for that case; a task alone is not such a permission.
- Change nothing on this computer without explicit permission from the user. That includes environment variables of a
  running shell (`export`, assigning `PATH`), dotfiles such as `~/.zshrc`, global tool configuration, package
  installations, `sudo` and anything outside this repository.
- Reading files and printing information is always allowed. Writing files inside the repository is the normal case;
  everything beyond that needs a request from the user.
- Announce every step that does more than reading or editing files in the repository — builds, package installations,
  parser generation, benchmarks, network calls with side effects — and run it only when asked.
- Pass environment variables per invocation (`VAR=… command`) instead of exporting them for the session.
- Never name a variable `path` or `PATH` in zsh. Both are bound to the `PATH` array, so `for path in …` empties `PATH`
  for the rest of the shell session.
- Use Node.js and TypeScript for tooling: `tsx`, Vitest, `esbuild`, `antlr-ng`, `antlr-tgen` and the `npm` scripts of
  this repository. Do not use python, perl, sed or awk for logic or file editing.
- Create files with `create` and change them with `edit`; a full rewrite replaces the previous content with `edit`
  instead of deleting and recreating the file. Never delete or move a file or folder with a shell command (`rm`, `mv`)
  and never write file content through redirection or heredocs — the IDE's language services cannot follow that, so
  diagnostics go stale. Creating the parent folder of a new file with `mkdir -p` is fine.

## What this repository is

`antlr4ng` is the TypeScript runtime for ANTLR4 grammars and the antlr-ng parser generator. It is a hand-written port
of the Java runtime, has no runtime dependencies and ships as an ESM/CJS bundle plus declaration files.

## Performance is the top priority

This runtime sits on the hot path of every lexer and parser built with it, so speed outranks every other concern:

- Never accept a performance regression, and never assume a change is free because it looks small. If a change touches
  a hot path (`LexerATNSimulator`, `ParserATNSimulator`, `ATNConfig(Set)`, `PredictionContext*`, `SemanticContext`,
  `IntervalSet`, `BitSet`, token streams, `MurmurHash`), measure it or choose the variant that is obviously cheaper.
- When several correct implementations exist, always take the fastest one — even if it is longer, less elegant or makes
  the bundle bigger. Order of priorities: correctness, then speed, then bundle size. Bundle size is secondary.
- Keep hot paths free of allocations, boxing, closure creation and repeated lookups; prefer direct field access over
  getters, helper calls and intermediate objects in inner loops, and never break the DFA caches.
- Extra checks and convenience accessors belong at the API boundary and in cold paths (setup, deserialization, error
  handling). In an inner loop the invariant is documented once and the access stays direct.

## Generated code

Generated sources are never edited by hand. They live in folders named `generated` (for example `tests/generated`,
`tests/bugs/generated`, `tests/benchmarks/generated`, `tests/rewriter/generated`, `src/tree/xpath/generated`), are not
committed and are recreated with the npm scripts. Change the grammar, the fixture or the template instead, then
regenerate. Generated folders are excluded from the type check and the linter.

## Quality gates

- `npm run check` (strict type check of `src` and `tests` with the native TypeScript compiler), `npm run lint` and
  `npm run test` are expected to be green; run them after changes.
- Keep the linter clean. Fix findings in the code instead of disabling rules; do not add new `eslint-disable`
  comments without asking.
- `npm run build` before running test suites that use generated parsers, because those import the package name
  `antlr4ng`, which resolves to `dist/` rather than `src/`.
- Benchmarks (`npm run run-benchmarks`, `npm run time-lexer-speed`), parser generation
  (`npm run generate-test-parsers`, `npm run generate-runtime-tests`) and the full suite (`npm run full-test`) are
  expensive or change tracked expectations. Run them only when the user asks for them; if you believe they are
  needed, ask and wait for the answer.

## Project conventions

The coding conventions of this repository live in [.github/copilot-instructions.md](.github/copilot-instructions.md).
They bind every agent, not only GitHub Copilot.

The reasoning behind the structural decisions (build pipeline, TypeScript setup, generated code, null modeling,
performance priority, agent rules) is recorded in [docs/adr/](docs/adr/README.md). Read the relevant record before you
change one of those areas, and add a new one when you make a decision that later work should not silently undo.

## Language

Source code, comments, documentation and commit messages are written in English. Reply to the user in the language
they write in.

## Documentation

`ReadMe.md` and `release-notes.md` change only when the user asks for it or when a release is prepared. Refactorings,
tests and internal fixes need no documentation change.

## Commits

- Commit only when the user asks for it. A finished task or a green test run is no reason to commit.
- Show the commit message and wait for approval before committing, even when the user did not ask to review it.
- Use present tense, imperative mood, in English (for example "Fix DFA edge lookup", not "Fixed …" or "Fixes …").
