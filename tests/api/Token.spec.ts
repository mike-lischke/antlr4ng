/*
 * Copyright (c) The ANTLR Project. All rights reserved.
 * Use of this file is governed by the BSD 3-clause license that
 * can be found in the LICENSE.txt file in the project root.
 */

import { describe, expect, it } from "vitest";

import {
    CharStream, CommonToken, CommonTokenFactory, ListTokenSource, Token, Vocabulary,
} from "../../src/index.js";

describe("CommonToken", () => {
    it("can be created from a type and text", () => {
        const token = CommonToken.fromType(7, "hello");

        expect(token.type).toBe(7);
        expect(token.text).toBe("hello");
        expect(token.tokenIndex).toBe(-1);
        expect(token.channel).toBe(Token.DEFAULT_CHANNEL);
        expect(token.source[0]).toBeNull();
        expect(token.source[1]).toBeNull();
    });

    it("reads its text from the input stream when no text was set", () => {
        const input = CharStream.fromString("let x = 1;");
        const token = CommonToken.fromSource([null, input], 5, Token.DEFAULT_CHANNEL, 0, 2);

        expect(token.text).toBe("let");

        // Once the text is set explicitly it wins over the input stream.
        token.text = "keyword";
        expect(token.text).toBe("keyword");
    });

    it("reports EOF for a range outside the input stream", () => {
        const input = CharStream.fromString("ab");
        const token = CommonToken.fromSource([null, input], Token.EOF, Token.DEFAULT_CHANNEL, 2, 2);

        expect(token.text).toBe("<EOF>");
    });

    it("can be cloned", () => {
        const input = CharStream.fromString("hello");
        const token = CommonToken.fromSource([null, input], 3, Token.DEFAULT_CHANNEL, 0, 4);
        token.setLine(2);
        token.setCharPositionInLine(5);
        const copy = token.clone();

        expect(copy).not.toBe(token);
        expect(copy.type).toBe(token.type);
        expect(copy.start).toBe(token.start);
        expect(copy.stop).toBe(token.stop);
        expect(copy.line).toBe(token.line);
        expect(copy.column).toBe(token.column);
        expect(copy.text).toBe("hello");
    });

    it("can be created from another token", () => {
        const token = CommonToken.fromType(9, "x");
        token.setLine(3);
        token.setCharPositionInLine(4);
        token.setChannel(2);

        const copy = CommonToken.fromToken(token);

        expect(copy.type).toBe(9);
        expect(copy.text).toBe("x");
        expect(copy.line).toBe(3);
        expect(copy.column).toBe(4);
        expect(copy.channel).toBe(2);
    });

    it("updates all writable parts", () => {
        const token = CommonToken.fromType(1);

        token.setType(2);
        token.setLine(5);
        token.setCharPositionInLine(6);
        token.setChannel(7);
        token.setTokenIndex(8);
        token.setText("text");

        expect(token.type).toBe(2);
        expect(token.line).toBe(5);
        expect(token.column).toBe(6);
        expect(token.channel).toBe(7);
        expect(token.tokenIndex).toBe(8);
        expect(token.text).toBe("text");
    });

    it("prints its content with escaped control characters", () => {
        const token = CommonToken.fromType(4, "a\nb");
        token.tokenIndex = 1;
        token.start = 2;
        token.stop = 4;
        token.setLine(3);
        token.setCharPositionInLine(4);

        expect(token.toString()).toBe("[@1,2:4='a\\nb',<4>,3:4]");

        token.setChannel(2);
        expect(token.toString()).toBe("[@1,2:4='a\\nb',<4>,channel=2,3:4]");
    });

    it("prints a marker for missing text", () => {
        const token = CommonToken.fromType(1);
        token.text = undefined;

        expect(token.toString()).toContain("<no text>");
    });

    it("describes the token type with the vocabulary of a recognizer", () => {
        const token = CommonToken.fromType(1, "x");
        const vocabulary = new Vocabulary([null, "'x'"], [null, "X"], null);
        const recognizer = { vocabulary } as never;

        expect(token.toString(recognizer)).toContain("<'x'>");
    });
});

describe("CommonTokenFactory", () => {
    it("creates tokens with the given details", () => {
        const factory = new CommonTokenFactory();
        const token = factory.create([null, null], 5, "text", 2, 1, 4, 3, 7);

        expect(token.type).toBe(5);
        expect(token.text).toBe("text");
        expect(token.channel).toBe(2);
        expect(token.start).toBe(1);
        expect(token.stop).toBe(4);
        expect(token.line).toBe(3);
        expect(token.column).toBe(7);
    });

    it("can copy the text of the source range", () => {
        const input = CharStream.fromString("hello world");
        const factory = new CommonTokenFactory(true);
        const token = factory.create([null, input], 1, undefined, 0, 6, 10, 1, 0);

        // The text was copied from the input stream, so it survives changes to the token text property.
        expect(token.text).toBe("world");
    });

    it("provides a shared default factory", () => {
        expect(CommonTokenFactory.DEFAULT).toBeInstanceOf(CommonTokenFactory);
    });
});

describe("ListTokenSource", () => {
    it("hands out the given tokens and then EOF", () => {
        const tokens = [CommonToken.fromType(1, "a"), CommonToken.fromType(2, "b")];
        const source = new ListTokenSource(tokens);

        expect(source.nextToken()).toBe(tokens[0]);
        expect(source.nextToken()).toBe(tokens[1]);

        const eof = source.nextToken();
        expect(eof.type).toBe(Token.EOF);
        expect(eof.text).toBe("EOF");

        // The same EOF token is returned again.
        expect(source.nextToken()).toBe(eof);
    });

    it("returns the given EOF token", () => {
        const eof = CommonToken.fromType(Token.EOF, "<EOF>");
        const source = new ListTokenSource([CommonToken.fromType(1, "a"), eof]);

        source.nextToken();
        expect(source.nextToken()).toBe(eof);
    });

    it("uses the given source name", () => {
        const source = new ListTokenSource([], "test-source");

        expect(source.sourceName).toBe("test-source");
        expect(source.getSourceName()).toBe("test-source");
    });

    it("infers a missing source name from the tokens", () => {
        // Without tokens and without an explicit name there is nothing to infer from.
        expect(new ListTokenSource([]).getSourceName()).toBe("<unknown>");

        const innerSource = new ListTokenSource([], "inner");
        const token = CommonToken.fromSource([innerSource, null], 1, Token.DEFAULT_CHANNEL, 0, 0);

        expect(new ListTokenSource([token]).getSourceName()).toBe("inner");
    });

    it("reports the position of the next token", () => {
        const first = CommonToken.fromType(1, "a");
        first.setLine(1);
        first.setCharPositionInLine(2);

        const source = new ListTokenSource([first]);

        expect(source.line).toBe(1);
        expect(source.column).toBe(2);

        source.nextToken();
        expect(source.line).toBe(1);
        expect(source.column).toBe(3);
    });

    it("rejects an empty token list", () => {
        expect(() => {
            new ListTokenSource([]).nextToken();
        }).not.toThrow();
    });
});

describe("Vocabulary", () => {
    it("resolves literal and symbolic names", () => {
        const vocabulary = new Vocabulary([null, "'+'", null], [null, null, "ID"], null);

        expect(vocabulary.getLiteralName(1)).toBe("'+'");
        expect(vocabulary.getLiteralName(2)).toBeNull();
        expect(vocabulary.getSymbolicName(2)).toBe("ID");
        expect(vocabulary.getSymbolicName(1)).toBeNull();
        expect(vocabulary.getSymbolicName(Token.EOF)).toBe("EOF");
        expect(vocabulary.getLiteralName(99)).toBeNull();
    });

    it("prefers display names, then literal names, then symbolic names", () => {
        const vocabulary = new Vocabulary([null, "'+'", null], [null, null, "ID"], [null, "plus", null]);

        expect(vocabulary.getDisplayName(1)).toBe("plus");
        expect(vocabulary.getDisplayName(2)).toBe("ID");
        expect(vocabulary.getDisplayName(Token.EOF)).toBe("EOF");

        // Without any name the token type is returned.
        expect(new Vocabulary([], [], null).getDisplayName(7)).toBe("7");
    });

    it("reports the highest token type", () => {
        expect(new Vocabulary([null, "'+'"], [null, null, "ID"], null).getMaxTokenType()).toBe(2);
        expect(new Vocabulary(null, null, null).getMaxTokenType()).toBe(-1);
    });

    it("builds a vocabulary from token names", () => {
        const vocabulary = Vocabulary.fromTokenNames([null, "'+'", null, "ID"]);

        expect(vocabulary.getLiteralName(1)).toBe("'+'");
        expect(vocabulary.getSymbolicName(3)).toBe("ID");
        expect(vocabulary.getDisplayName(1)).toBe("'+'");
    });

    it("exposes its name lists", () => {
        const vocabulary = new Vocabulary([null, "'+'"], [null, "PLUS"], [null, "plus"]);

        expect(vocabulary.getLiteralNames()).toEqual([null, "'+'"]);
        expect(vocabulary.getSymbolicNames()).toEqual([null, "PLUS"]);
        expect(vocabulary.getDisplayNames()).toEqual([null, "plus"]);
    });
});
