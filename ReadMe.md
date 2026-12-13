[![GitHub Workflow Status (with event)](https://img.shields.io/github/actions/workflow/status/mike-lischke/antlr4ng/nodejs.yml?style=for-the-badge&logo=github)](https://github.com/mike-lischke/antlr4ng/actions/workflows/nodejs.yml)
[![Weekly Downloads](https://img.shields.io/npm/dw/antlr4ng?style=for-the-badge&color=blue)](https://www.npmjs.com/package/antlr4ng)
[![npm version](https://img.shields.io/npm/v/antlr4ng?style=for-the-badge&color=yellow)](https://www.npmjs.com/package/antlr4ng)

<p align="center">
<img src="https://raw.githubusercontent.com/antlr-ng/antlr-ng/main/docs/antlr-ng-logo1.svg" title="ANTLR Next Generation" alt="antlr-ng the parser generator" height="200"/><br/>
<label style="font-size: 90%">Part of the Next Generation ANTLR Project</label>
</p>
<hr />

# TypeScript Runtime for antlr-ng and ANTLR4

This package contains a TypeScript runtime implementation for antlr-ng (and ANTLR4). It implements everything what the Java runtime does, except for the `UnbufferedCharStream` class, which requires a streaming source compatible with both Node.js and browsers. Other notable differences from the original JS source.

- Numerous bug fixes and other changes.
- No differentiation between node and browser environments.
- Use the [antlr-ng](https://github.com/mike-lischke/antlr-ng) tool to generate parsers and lexers that are compatible with this runtime.

> The package requires ES2022 (ES6) or newer, for features like static initialization blocks in classes and private properties (`#field`). It is recommended to use the latest TypeScript version.

## Installation

To install the package, run the following command:

```bash
npm install antlr4ng
```

If you come from one of the other JS/TS runtimes, you may have to adjust your code a bit. The antlr4ng package more strictly exposes the Java nullability for certain members. This will require that you either use the non-null assertion operator to force the compiler to accept your code, or you have to check for null values before accessing a member. The latter is the recommended way, as it is safer.

Additionally, some members have been renamed to more TypeScript like names. The following table shows the most important changes:

| Old Name | New Name |
| -------- | -------- |
| `Parser._ctx` | `Parser.context` |
| `Parser._errHandler` | `Parser.errorHandler` |
| `Parser._input` | `Parser.inputStream` |
| `Recognizer._interp` | `Recognizer.interpreter` |

## Usage

The following example shows how to use the runtime to parse a simple expression, assuming you have generated the lexer and parser files for the grammar and placed them in a subfolder folder called `generated`. The "Getting Started" documentation section on the [antlr-ng](https://www.antlr-ng.org) website explains in detail how to install the tool and generate the files. Assume we have this expression grammar:

```antlr
grammar Expression;

start:
    expression
;

expression:
    expression '*' expression   # multiply
    | expression '/' expression # divide
    | expression '+' expression # add
    | expression '-' expression # subtract
    | number                    # simple
;

number:
    NUMBER
;

NUMBER:
    [0-9]+
;

WS:
    [ \t\r\n]+ -> skip
;

```

```typescript
import { CharStream, CommonTokenStream } from "antlr4ng";
import { ExpressionLexer } from "./generated/ExpressionLexer.js";
import {
    ExpressionParser, type AddContext, type MultiplyContext, type SimpleContext
} from "./generated/ExpressionParser.js";

const input = "1 + 2 * 3";
const inputStream = CharStream.fromString(input);
const lexer = new ExpressionLexer(inputStream);
const tokenStream = new CommonTokenStream(lexer);
const parser = new ExpressionParser(tokenStream);
const tree = parser.start();
```

You can then use the generated parser to walk the parse tree, for example with a visitor to evaluate the expression:

```typescript
import { ExpressionVisitor } from "./generated/ExpressionVisitor.js";

class MyVisitor extends ExpressionVisitor<number> {
    public visitAdd = (ctx: AddContext): number => {
        return this.visit(ctx.expression(0)!)! + this.visit(ctx.expression(1)!)!;
    };

    public visitMultiply = (ctx: MultiplyContext): number => {
        return this.visit(ctx.expression(0)!)! * this.visit(ctx.expression(1)!)!;
    };

    public visitSimple = (ctx: SimpleContext): number => {
        return Number.parseInt(ctx.number().NUMBER().getText(), 10);
    };
}

const visitor = new MyVisitor();
const result = visitor.visit(tree);
console.log(result); // prints "7"
```

## Installing Development Dependencies

While antlr4ng has no runtime dependencies (no 3rd party libs are used at runtime), there are a number of dev dependencies that are used to run the benchmarks or create custom builds. So, before you do anything else in the repo after cloning it, install the depedencies by running

```bash
npm i
```

in the root folder of the repo. The development tooling requires Node.js 24.15 or newer (or Node.js 26+); CI runs the build and tests on Node.js 24 and 26. Once the installation has completed successfully you should be able to use any of the NPM scripts in the project. For example, to type check the sources with the native TypeScript compiler (TypeScript 7 preview) run:

```bash
npm run check
```

and to generate a release build without source maps run:

```bash
npm run build
```

which will create the `dist/` folder and store the bundled sources for CommonJS and ESM there.

## Tests and Benchmarks

This runtime is monitored for performance regressions. The comparison with the other ANTLR4 runtimes is maintained in the [antlr4-runtime-benchmarks](https://github.com/mike-lischke/antlr4-runtime-benchmarks) repository, which measures the same grammar with the same input files for every runtime. The results of the local benchmark run in this repository are refreshed with every release.

### Running the Tests

There are a number NPM scripts in the project that are related to testing. The first step is the generation of the test parsers:

```bash
npm run generate-test-parsers
```

followed by the generation of the runtime tests:

```bash
npm run generate-runtime-tests
```

and the build of the package:

```bash
npm run build
```

After that you can either execute different suites separately or as a whole.

|Test|Script|
|---|---|
|Unit tests|`npm run test`|
|MySQL benchmark|`npm run run-benchmarks`|
|Lexer speed test|`npm run time-lexer-speed`|
| All together|`npm run full-test`|

The unit tests consist of tests for individual classes in the runtime (API tests) and the runtime test suite ported from Java.

This suite consists of 809 tests and runs in about a second with a warm Vitest transform cache; when the cache is cold (for example after a clean checkout) it takes about 3s, mostly for transforming the specs.

### MySQL Benchmark

The MySQL grammar is one of the largest and most complex grammars you can find for ANTLR4, which makes it a good test case for parser testing. The cross-runtime comparison is maintained in the [antlr4-runtime-benchmarks](https://github.com/mike-lischke/antlr4-runtime-benchmarks) repository, together with the grammars, generated recognizers and runners of all targets, the full methodology, the cold runs and the lexing/parsing split per fixture.

All times are in milliseconds and cover a warm run over the three input files: each runtime parses the fixtures five times and the two slowest passes are dropped. The values were taken on 2026-12-13 with an Apple M4 Max (36 GB RAM, macOS 27.2.1) and antlr4ng 3.1.0:

|Runtime|Version|statements.txt|bitrix_queries_cut.sql|sakila-data.sql|Total|
|:---|---:|---:|---:|---:|---:|
|antlr4-cpp|4.13.2|54|30|2185|**2269**|
|antlr4wasm|4.13.2 \*|72|37|2360|**2469**|
|antlr4ng|3.1.0|123|64|4669|**4856**|
|antlr4|4.13.2|155|74|7290|**7519**|
|antlr4ts|0.5.0-alpha.4|178|91|7387|**7656**|
|antlr-rust|0.12.0 \*|81|62|1831|**1974**|

![MySQL parser benchmarks](docs/charts/mysql.svg)

antlr4ng is the fastest JavaScript/TypeScript runtime in this list: it needs about 37% less time than `antlr4ts` (the next fastest JS/TS runtime) across the three fixtures, and about 36% less than `antlr4` for the large inserts. Of the listed runtimes only the compiled targets are faster; the native C++ runtime needs less than half the time of antlr4ng.

Note on the measurement method: the benchmark repository transpiles the TypeScript targets with esbuild and measures the resulting JavaScript. It does not measure through the `tsx` loader, because `tsx` always enables esbuild's `keepNames`. That option emits a `static { __name(this, "…") }` block per class, which defines the class name with `Object.defineProperty` and moves the constructor into dictionary mode, so every read of a static token constant (`PParser.T0`, …) becomes a hash lookup. The generated recognizers read those constants in their innermost loops, which is why `keepNames` doubled the `antlr4ts` constant-folding parse time (43 ms to 195 ms) and made `antlr4` 7–15% slower. Without it the measured times match the tsc build.

\* antlr4wasm is the C++ target compiled to WebAssembly with Emscripten, not a separate runtime. The antlr-rust target still runs on runtime version 0.12.0, because the current release moved to a new semantic hook API that the benchmark has not been ported to yet.

Note the high lexer execution times, which are due to the complexity of the MySQL lexer, featuring:

- 126 predicates
- 40 lexer actions

The input files are:

- `statements.txt` — the query collection with more than 900 MySQL queries of all kinds, from comment-only statements to complex stored procedures, including deeply nested select queries that can easily exhaust the available stack space. The minimum MySQL server version used is 8.4.0.
- `bitrix_queries_cut.sql` — a copy of the largest test file in [grammars-v4](https://github.com/antlr/grammars-v4/tree/master/sql/mysql/Positive-Technologies/examples), which is known to be very slow to parse with other MySQL grammars.
- `sakila-data.sql` — the large binary inserts file. It contains only a few dozen queries, but they are really large and deeply recursive, so they stress the prediction engine of the parser and often touch uncached DFA states. One query contains binary (image) data with input characters from the entire UTF-8 range.

### Benchmarking This Repository

The table above is produced by the benchmark repository, which measures the published runtime packages. To measure the sources of this repository instead, with the lexing and parsing times reported separately, run:

```bash
npm run build
npm run run-benchmarks
```

The runner parses all three files once with a cold DFA and then in five warm passes, for which the two slowest passes are dropped. The run for release 3.1.0 on an Apple M4 Max (36 GB RAM, macOS 27.2.1, Node.js 26.15.0) took:

|Fixture|Cold total|Warm lexing|Warm parsing|Warm total|
|:---|---:|---:|---:|---:|
|statements.txt|1509|84|40|124|
|bitrix_queries_cut.sql|204|42|28|70|
|sakila-data.sql|4861|4150|694|4844|
|**Total**|**6574**|**4276**|**762**|**5038**|

The two tables are not directly comparable: this runner splits the input with `determineStatementRanges` and drops statements below server version 8.4, while the benchmark repository splits on `$$$`. This runner is also started through `tsx`, so esbuild's `keepNames` is active here (see the note above), while the benchmark repository measures transpiled output. Compare each table only with its own earlier runs. This table is refreshed with every release.

### Lexer Speed Test

In addition to the main benchmarks, we've included the lexer speed test set in our TypeScript implementation. This set of tests, originally part of the Java runtime benchmarks, was created when Unicode support was added to ANTLR4. It measures the speed of lexing various Unicode lexemes using a lexer generated from the Java grammar.

The original Java execution times have been taken on OS X with a 4 GHz Intel Core i7 (Java VM args: `-Xms2G -Xmx8g`):

```bash
                load_new_utf8 average time   232µs size 131232b over 3500 loads of 29038 symbols from Parser.java
                load_new_utf8 average time    69µs size  32928b over 3500 loads of  7625 symbols from RuleContext.java
                load_new_utf8 average time   210µs size  65696b over 3500 loads of 13379 symbols from udhr_hin.txt

            lex_new_java_utf8 average time   439µs over 2000 runs of 29038 symbols
            lex_new_java_utf8 average time   969µs over 2000 runs of 29038 symbols DFA cleared

        lex_new_grapheme_utf8 average time  4034µs over  400 runs of  6614 symbols from udhr_kor.txt
        lex_new_grapheme_utf8 average time  4173µs over  400 runs of  6614 symbols from udhr_kor.txt DFA cleared
        lex_new_grapheme_utf8 average time  7680µs over  400 runs of 13379 symbols from udhr_hin.txt
        lex_new_grapheme_utf8 average time  7946µs over  400 runs of 13379 symbols from udhr_hin.txt DFA cleared
        lex_new_grapheme_utf8 average time    70µs over  400 runs of    85 symbols from emoji.txt
        lex_new_grapheme_utf8 average time    82µs over  400 runs of    85 symbols from emoji.txt DFA cleared
```

The execute times on last release of this runtime have been measured as:

```bash
                loadNewUTF8 average time    22µs size  29191b over 3500 loads of 29191 symbols from Parser.java
                loadNewUTF8 average time     6µs size   7552b over 3500 loads of  7552 symbols from RuleContext.java
                loadNewUTF8 average time    11µs size  31784b over 3500 loads of 13379 symbols from udhr_hin.txt

             lexNewJavaUTF8 average time   418µs over 2000 runs of 29191 symbols
             lexNewJavaUTF8 average time  1112µs over 2000 runs of 29191 symbols DFA cleared

         lexNewGraphemeUTF8 average time  4511µs over  400 runs of  6614 symbols from udhr_kor.txt
         lexNewGraphemeUTF8 average time  4592µs over  400 runs of  6614 symbols from udhr_kor.txt DFA cleared
         lexNewGraphemeUTF8 average time  7455µs over  400 runs of 13379 symbols from udhr_hin.txt
         lexNewGraphemeUTF8 average time  7559µs over  400 runs of 13379 symbols from udhr_hin.txt DFA cleared
         lexNewGraphemeUTF8 average time   110µs over  400 runs of    85 symbols from emoji.txt
         lexNewGraphemeUTF8 average time   128µs over  400 runs of    85 symbols from emoji.txt DFA cleared
```

Note: Some of the corpus sizes differ due to the restructuring of the test. However, the numbers are not directly comparable anyway, as they were taken on different machines.

## Release Notes

See [release-notes](release-notes.md).
