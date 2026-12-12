# Architecture Decision Records

Short records of the decisions that shape this repository. Each file states the context, the decision, its
consequences and the alternatives that were considered, so a later change can be judged against the reasoning instead
of the outcome.

| ADR | Title |
|---|---|
| [0001](0001-hand-written-port-of-the-java-runtime.md) | Port the Java runtime by hand |
| [0002](0002-esbuild-bundles-typescript-emits-declarations.md) | Bundle with esbuild, emit declarations with tsc |
| [0003](0003-typescript-7-side-by-side.md) | Run TypeScript 7 side by side with the 6.x API |
| [0004](0004-strict-typescript-and-green-gates.md) | Strict TypeScript with fully green gates |
| [0005](0005-generated-code-is-never-edited.md) | Generated code is never edited and never checked |
| [0006](0006-model-java-null-placeholders-explicitly.md) | Model Java's null placeholders explicitly |
| [0007](0007-performance-is-the-top-priority.md) | Performance is the top priority |
| [0008](0008-agent-instructions-live-in-the-repository.md) | Agent instructions live in the repository |

The operational rules for agents and contributors are in [../../AGENTS.md](../../AGENTS.md) and
[../../.github/copilot-instructions.md](../../.github/copilot-instructions.md); the ADRs explain *why* those rules
look the way they do.
