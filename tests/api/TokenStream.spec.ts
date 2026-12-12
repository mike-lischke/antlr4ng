/*
 * Copyright (c) The ANTLR Project. All rights reserved.
 * Use of this file is governed by the BSD 3-clause license that
 * can be found in the LICENSE.txt file in the project root.
 */

import { describe, expect, it } from "vitest";

import {
    BufferedTokenStream, CharStream, CommonToken, CommonTokenStream, Interval, ListTokenSource, Token,
    UnbufferedTokenStream,
} from "../../src/index.js";

/**
 * Creates a token source with the given token type, text and channel, positioned as if the tokens were lexed.
 *
 * @param entries The token type, text and optional channel of each token.
 *
 * @returns The created tokens.
 */
const createTokens = (entries: Array<[number, string, number?]>): CommonToken[] => {
    let start = 0;
    let index = 0;

    return entries.map(([type, text, channel]) => {
        const token = CommonToken.fromSource([null, CharStream.fromString(entries.map((entry) => {
            return entry[1];
        }).join(""))], type, channel ?? Token.DEFAULT_CHANNEL, start, start + text.length - 1);
        token.setTokenIndex(index++);
        start += text.length;

        return token;
    });
};

describe("BufferedTokenStream", () => {
    it("fills lazily and reports its size", () => {
        const tokens = createTokens([[1, "a"], [2, "b"], [Token.EOF, ""]]);
        const stream = new BufferedTokenStream(new ListTokenSource(tokens));

        // A buffered stream starts uninitialized, the first look-ahead fetches the first token.
        expect(stream.index).toBe(-1);
        expect(stream.LA(1)).toBe(1);
        expect(stream.index).toBe(0);
        expect(stream.LA(2)).toBe(2);

        stream.fill();
        expect(stream.size).toBe(3);
        expect(stream.LA(3)).toBe(Token.EOF);
    });

    it("consumes and seeks", () => {
        const tokens = createTokens([[1, "a"], [2, "b"], [3, "c"], [Token.EOF, ""]]);
        const stream = new BufferedTokenStream(new ListTokenSource(tokens));

        // Consume is meant to be called after a look-ahead, which initializes the stream.
        expect(stream.LA(1)).toBe(1);
        stream.consume();
        expect(stream.index).toBe(1);
        expect(stream.LA(1)).toBe(2);

        stream.seek(0);
        expect(stream.index).toBe(0);
        expect(stream.LA(1)).toBe(1);

        // Consuming the EOF token is an error.
        stream.seek(3);
        expect(stream.LA(1)).toBe(Token.EOF);
        expect(() => {
            stream.consume();
        }).toThrow(/cannot consume EOF/);
    });

    it("returns tokens by absolute index", () => {
        const tokens = createTokens([[1, "a"], [2, "b"], [Token.EOF, ""]]);
        const stream = new BufferedTokenStream(new ListTokenSource(tokens));
        stream.fill();

        expect(stream.get(0)).toBe(tokens[0]);
        expect(stream.get(1)).toBe(tokens[1]);
    });

    it("returns look-behind and look-ahead tokens", () => {
        const tokens = createTokens([[1, "a"], [2, "b"], [Token.EOF, ""]]);
        const stream = new BufferedTokenStream(new ListTokenSource(tokens));

        expect(stream.LT(-1)).toBeNull();
        expect(stream.LT(0)).toBeNull();

        stream.consume();
        expect(stream.LT(-1)).toBe(tokens[0]);
        expect(stream.LB(1)).toBe(tokens[0]);
        expect(stream.LB(2)).toBeNull();
        expect(stream.LT(1)).toBe(tokens[1]);
    });

    it("returns tokens by type", () => {
        const tokens = createTokens([[1, "a"], [2, "b"], [1, "c"], [Token.EOF, ""]]);
        const stream = new BufferedTokenStream(new ListTokenSource(tokens));
        stream.fill();

        expect(stream.getTokens(0, 2, new Set([1]))).toEqual([tokens[0], tokens[2]]);
        expect(stream.getTokens(1, 2)).toEqual([tokens[1], tokens[2]]);

        expect(() => {
            stream.getTokens(0, 5);
        }).toThrow(/not in 0\.\.3/);
    });

    it("collects hidden tokens around a token", () => {
        const tokens = createTokens([
            [1, "a"],
            [2, " "],
            [3, "b"],
            [2, "\n"],
            [4, "c"],
            [Token.EOF, ""],
        ]);
        tokens[1].setChannel(Token.HIDDEN_CHANNEL);
        tokens[3].setChannel(Token.HIDDEN_CHANNEL);

        const stream = new BufferedTokenStream(new ListTokenSource(tokens));

        expect(stream.getHiddenTokensToRight(0)).toEqual([tokens[1]]);
        expect(stream.getHiddenTokensToLeft(2)).toEqual([tokens[1]]);
        expect(stream.getHiddenTokensToRight(2)).toEqual([tokens[3]]);
        expect(stream.getHiddenTokensToLeft(0)).toBeUndefined();
    });

    it("returns its source name and text", () => {
        const tokens = createTokens([[1, "hello"], [2, " "], [3, "world"], [Token.EOF, ""]]);
        const stream = new BufferedTokenStream(new ListTokenSource(tokens, "source"));
        stream.fill();

        expect(stream.getSourceName()).toBe("source");
        expect(stream.getText()).toBe("hello world");
        expect(stream.getTextFromInterval(Interval.of(0, 0))).toBe("hello");
        expect(stream.getTextFromInterval(Interval.of(2, 2))).toBe("world");
    });

    it("skips to the next token on a channel", () => {
        const tokens = createTokens([[1, "a"], [2, " "], [3, "b"], [Token.EOF, ""]]);
        tokens[1].setChannel(Token.HIDDEN_CHANNEL);

        const stream = new BufferedTokenStream(new ListTokenSource(tokens));
        stream.fill();

        expect(stream.nextTokenOnChannel(1, Token.DEFAULT_CHANNEL)).toBe(2);

        // A token on the requested channel is its own previous on-channel token.
        expect(stream.previousTokenOnChannel(2, Token.DEFAULT_CHANNEL)).toBe(2);
        expect(stream.previousTokenOnChannel(1, Token.DEFAULT_CHANNEL)).toBe(0);
    });
});

describe("CommonTokenStream", () => {
    it("skips tokens on other channels", () => {
        const tokens = createTokens([[1, "a"], [2, " "], [3, "b"], [Token.EOF, ""]]);
        tokens[1].setChannel(Token.HIDDEN_CHANNEL);

        const stream = new CommonTokenStream(new ListTokenSource(tokens));

        expect(stream.LT(1)).toBe(tokens[0]);
        expect(stream.LT(2)).toBe(tokens[2]);

        stream.consume();
        expect(stream.LT(1)).toBe(tokens[2]);
    });

    it("counts the tokens on its channel", () => {
        const tokens = createTokens([[1, "a"], [2, " "], [3, "b"], [Token.EOF, ""]]);
        tokens[1].setChannel(Token.HIDDEN_CHANNEL);

        const stream = new CommonTokenStream(new ListTokenSource(tokens));
        stream.fill();

        expect(stream.getNumberOfOnChannelTokens()).toBe(3);
    });

    it("respects a different channel", () => {
        const tokens = createTokens([[1, "a"], [2, " "], [3, "b"], [Token.EOF, ""]]);
        tokens[1].setChannel(Token.HIDDEN_CHANNEL);

        const stream = new CommonTokenStream(new ListTokenSource(tokens), Token.HIDDEN_CHANNEL);

        expect(stream.LT(1)).toBe(tokens[1]);
    });
});

describe("UnbufferedTokenStream", () => {
    it("reads tokens from the source and cannot report its size", () => {
        const tokens = createTokens([[1, "a"], [2, "b"], [Token.EOF, ""]]);
        const stream = new UnbufferedTokenStream(new ListTokenSource(tokens));

        expect(stream.LA(1)).toBe(1);
        expect(stream.get(0)).toBe(tokens[0]);

        expect(() => {
            return stream.size;
        }).toThrow(/cannot know its size/);
    });

    it("consumes and reports look-behind tokens", () => {
        const tokens = createTokens([[1, "a"], [2, "b"], [3, "c"], [Token.EOF, ""]]);
        const stream = new UnbufferedTokenStream(new ListTokenSource(tokens));

        expect(stream.LA(1)).toBe(1);
        stream.consume();
        expect(stream.index).toBe(1);
        expect(stream.LT(-1)).toBe(tokens[0]);
        expect(stream.LT(1)).toBe(tokens[1]);

        // Without a marker the buffer holds only the current token, so seeking back is not possible.
        expect(() => {
            stream.seek(0);
        }).toThrow(/negative index/);
    });

    it("returns text for an interval inside the buffer window", () => {
        const tokens = createTokens([[1, "ab"], [2, "cd"], [Token.EOF, ""]]);
        const stream = new UnbufferedTokenStream(new ListTokenSource(tokens));

        expect(stream.getTextFromInterval(Interval.of(0, 0))).toBe("ab");

        // Reading past the filled part of the buffer is an error, the window is not silently extended.
        expect(() => {
            stream.getTextFromInterval(Interval.of(0, 1));
        }).toThrow(/No token buffered at index 1/);

        expect(() => {
            stream.getTextFromInterval(Interval.of(0, 500));
        }).toThrow(/not in token buffer window/);
    });

    it("keeps buffered tokens until the last marker is released", () => {
        const tokens = createTokens([[1, "a"], [2, "b"], [Token.EOF, ""]]);
        const stream = new UnbufferedTokenStream(new ListTokenSource(tokens));

        expect(stream.LA(1)).toBe(1);

        const marker = stream.mark();
        stream.consume();
        expect(stream.index).toBe(1);
        expect(stream.LA(1)).toBe(2);

        // Releasing the marker drops the consumed token, the remaining buffer starts at the current token.
        stream.release(marker);
        expect(stream.index).toBe(1);
        expect(stream.LA(1)).toBe(2);
    });

    it("rejects an invalid marker", () => {
        const tokens = createTokens([[1, "a"], [Token.EOF, ""]]);
        const stream = new UnbufferedTokenStream(new ListTokenSource(tokens));

        expect(() => {
            stream.release(-5);
        }).toThrow(/invalid marker/);
    });
});
