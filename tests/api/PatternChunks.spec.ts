/*
 * Copyright (c) The ANTLR Project. All rights reserved.
 * Use of this file is governed by the BSD 3-clause license that
 * can be found in the LICENSE.txt file in the project root.
 */

import { describe, expect, it } from "vitest";

import {
    CannotInvokeStartRuleError, MultiMap, ParseTree, ParseTreeMatch, ParseTreePattern, ParseTreePatternMatcher,
    RuleTagToken, StartRuleDoesNotConsumeFullPatternError, TagChunk, TextChunk, Token, TokenTagToken,
} from "../../src/index.js";

describe("Pattern chunks", () => {
    it("prints text chunks quoted", () => {
        const chunk = new TextChunk("hello");

        expect(chunk.text).toBe("hello");
        expect(chunk.toString()).toBe("'hello'");
    });

    it("stores a tag chunk with and without label", () => {
        const plain = new TagChunk("name");
        expect(plain.tag).toBe("name");
        expect(plain.label).toBeUndefined();
        expect(plain.toString()).toBe("name");

        const labelled = new TagChunk("x", "name");
        expect(labelled.label).toBe("x");
        expect(labelled.tag).toBe("name");
        expect(labelled.toString()).toBe("x:name");
    });

    it("rejects an empty tag", () => {
        expect(() => {
            new TagChunk("");
        }).toThrow(/tag cannot be null or empty/);
    });
});

describe("Pattern tokens", () => {
    it("describes a rule tag token", () => {
        const token = new RuleTagToken("expression", 42);

        expect(token.ruleName).toBe("expression");
        expect(token.type).toBe(42);
        expect(token.channel).toBe(Token.DEFAULT_CHANNEL);
        expect(token.text).toBe("<expression>");
        expect(token.toString()).toBe("expression:42");
        expect(token.tokenIndex).toBe(-1);
        expect(token.start).toBe(-1);
        expect(token.stop).toBe(-1);
        expect(token.line).toBe(0);
        expect(token.column).toBe(-1);
        expect(token.inputStream).toBeNull();
        expect(token.tokenSource).toBeNull();
    });

    it("keeps the label of a rule tag token", () => {
        const token = new RuleTagToken("expression", 42, "lhs");

        expect(token.label).toBe("lhs");
        expect(token.text).toBe("<lhs:expression>");
        expect(token.toString()).toBe("expression:42");
    });

    it("describes a token tag token", () => {
        const token = new TokenTagToken("ID", 7);

        expect(token.tokenName).toBe("ID");
        expect(token.type).toBe(7);
        expect(token.text).toBe("<ID>");
        expect(token.toString()).toBe("ID:7");

        const labelled = new TokenTagToken("ID", 7, "id");
        expect(labelled.label).toBe("id");
        expect(labelled.text).toBe("<id:ID>");
        expect(labelled.toString()).toBe("ID:7");
    });
});

describe("ParseTreeMatch", () => {
    /**
     * Creates a match object for the given labels.
     *
     * The pattern object is only used for reporting, so an object with the needed getters is enough.
     *
     * @param labels The labels to report.
     * @param mismatchedNode The node that failed to match, if any.
     *
     * @returns The match object.
     */
    const createMatch = (labels: MultiMap<string, ParseTree>, mismatchedNode?: ParseTree): ParseTreeMatch => {
        const tree = { getText: () => {
            return "text";
        } } as never;

        const pattern = {
            getPattern: () => {
                return "pattern";
            },
        } as unknown as ParseTreePattern;

        return new ParseTreeMatch(tree, pattern, labels, mismatchedNode);
    };

    it("reports success and failure", () => {
        const labels = new MultiMap<string, ParseTree>();
        const tree = { } as never;
        labels.map("x", tree);

        expect(createMatch(labels).succeeded()).toBe(true);
        expect(createMatch(labels, tree).succeeded()).toBe(false);
        expect(createMatch(labels, tree).getMismatchedNode()).toBe(tree);
    });

    it("returns all nodes for a label", () => {
        const labels = new MultiMap<string, ParseTree>();
        const first = { } as never;
        const second = { } as never;
        labels.map("x", first);
        labels.map("x", second);

        const match = createMatch(labels);

        // get returns the last node for the label, getAll all of them.
        expect(match.get("x")).toBe(second);
        expect(match.getAll("x")).toEqual([first, second]);
        expect(match.getAll("y")).toEqual([]);
        expect(match.get("y")).toBeNull();
        expect(match.getLabels()).toBe(labels);
    });

    it("prints a summary", () => {
        const labels = new MultiMap<string, ParseTree>();
        labels.map("x", { } as never);

        expect(createMatch(labels).toString()).toBe("Match succeeded; found 1 labels");
        expect(createMatch(labels, { } as never).toString()).toBe("Match failed; found 1 labels");
    });
});

describe("ParseTreePatternMatcher", () => {
    it("requires a lexer and a parser", () => {
        // The matcher is a thin wrapper, so the objects only need to fulfill the constructor parameter types.
        const matcher = new ParseTreePatternMatcher({} as never, {} as never);

        expect(matcher).toBeInstanceOf(ParseTreePatternMatcher);
    });
});

describe("Pattern errors", () => {
    it("keeps the cause of an unusable start rule", () => {
        const cause = new Error("no start rule");
        const error = new CannotInvokeStartRuleError(cause);

        expect(error).toBeInstanceOf(Error);
        expect(error.cause).toBe(cause);
    });

    it("reports a pattern that is not consumed in full", () => {
        expect(new StartRuleDoesNotConsumeFullPatternError()).toBeInstanceOf(Error);
    });
});
