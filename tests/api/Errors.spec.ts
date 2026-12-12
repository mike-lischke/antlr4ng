/*
 * Copyright (c) The ANTLR Project. All rights reserved.
 * Use of this file is governed by the BSD 3-clause license that
 * can be found in the LICENSE.txt file in the project root.
 */

import { describe, expect, it, vi } from "vitest";

import {
    ATN, ATNConfigSet, BailErrorStrategy, BaseErrorListener, BasicState, BufferedTokenStream, CharStream,
    CommonToken, ConsoleErrorListener, FailedPredicateException, InputMismatchException, LexerNoViableAltException,
    ListTokenSource, NoViableAltException, Parser, ParserRuleContext, ParseCancellationException, PredicateTransition,
    ProxyErrorListener, RecognitionException, TerminalNode, Token, TraceListener,
} from "../../src/index.js";

const tokens = [CommonToken.fromType(1, "a"), CommonToken.fromType(Token.EOF, "<EOF>")];

/**
 * Creates a parser stub, providing the parts the error handling code reads.
 *
 * @returns The stub parser.
 */
const createParser = (): Parser => {
    const parser = {
        inputStream: new BufferedTokenStream(new ListTokenSource(tokens)),
        context: new ParserRuleContext(null, -1),
        state: 7,
        ruleNames: ["start"],
        getCurrentToken: () => {
            return tokens[0];
        },
    };

    return parser as unknown as Parser;
};

/**
 * Creates a parser stub that reports the given ATN and state.
 *
 * @param atn The ATN the stub parser uses.
 * @param state The current state of the stub parser.
 *
 * @returns The stub parser.
 */
const createPredicateParser = (atn: ATN, state: number): Parser => {
    const parser = {
        inputStream: new BufferedTokenStream(new ListTokenSource(tokens)),
        context: new ParserRuleContext(null, -1),
        state,
        atn,
        getCurrentToken: () => {
            return tokens[0];
        },
    };

    return parser as unknown as Parser;
};

describe("Recognition exceptions", () => {
    it("carries state, offending token and context", () => {
        const parser = createParser();
        const exception = new InputMismatchException(parser);

        expect(exception).toBeInstanceOf(RecognitionException);
        expect(exception.offendingState).toBe(7);
        expect(exception.offendingToken).toBe(tokens[0]);
        expect(exception.ctx).toBe(parser.context);
    });

    it("remembers the start token of a failed alternative", () => {
        const parser = createParser();
        const exception = new NoViableAltException(parser);

        expect(exception.startToken).toBe(tokens[0]);
        expect(exception.offendingToken).toBe(tokens[0]);
        expect(exception.deadEndConfigs).toBeNull();
    });

    it("can be converted to a cancellation error", () => {
        const cause = new InputMismatchException(createParser());
        const cancellation = new ParseCancellationException(cause);

        expect(cancellation).toBeInstanceOf(Error);
        expect(cancellation.cause).toBe(cause);
    });

    it("takes rule and predicate index from a predicate transition", () => {
        const atn = new ATN(ATN.PARSER, 5);
        const state = new BasicState();
        atn.addState(state);
        state.addTransition(new PredicateTransition(new BasicState(), 3, 4, false));

        const exception = new FailedPredicateException(createPredicateParser(atn, state.stateNumber), "x > 1");

        expect(exception).toBeInstanceOf(RecognitionException);
        expect(exception.message).toBe("failed predicate: {x > 1}?");
        expect(exception.predicate).toBe("x > 1");
        expect(exception.ruleIndex).toBe(3);
        expect(exception.predicateIndex).toBe(4);
    });

    it("falls back to the default indices and accepts a custom message", () => {
        const atn = new ATN(ATN.PARSER, 5);
        const state = new BasicState();
        atn.addState(state);

        const exception = new FailedPredicateException(createPredicateParser(atn, state.stateNumber), undefined,
            "custom");

        expect(exception.message).toBe("custom");
        expect(exception.ruleIndex).toBe(0);
        expect(exception.predicateIndex).toBe(0);
        expect(exception.offendingToken).toBe(tokens[0]);
        expect(new FailedPredicateException(createPredicateParser(atn, 0)).message)
            .toBe("failed predicate: {no predicate}?");
    });

    it("reports the character where the lexer got stuck", () => {
        const input = CharStream.fromString("abc");
        const configs = new ATNConfigSet();

        const exception = new LexerNoViableAltException(null, input, 1, configs);

        expect(exception).toBeInstanceOf(RecognitionException);
        expect(exception.startIndex).toBe(1);
        expect(exception.deadEndConfigs).toBe(configs);
        expect(exception.toString()).toBe("LexerNoViableAltException(b)");
    });

    it("reports no character for an unknown start index", () => {
        const input = CharStream.fromString("abc");
        const exception = new LexerNoViableAltException(null, input, -1, new ATNConfigSet());

        expect(exception.toString()).toBe("LexerNoViableAltException()");
    });
});

describe("Error listeners", () => {
    it("does nothing in the base listener", () => {
        const listener = new BaseErrorListener();

        expect(() => {
            listener.syntaxError(createParser(), null, 1, 2, "message", null);
        }).not.toThrow();
    });

    it("prints syntax errors for the console listener", () => {
        const spy = vi.spyOn(console, "error").mockImplementation(() => {
            // Only the call matters.
        });

        try {
            ConsoleErrorListener.instance.syntaxError(null, null, 3, 4, "unexpected token", null);
            expect(spy).toHaveBeenCalledWith("line 3:4 unexpected token");
        } finally {
            spy.mockRestore();
        }
    });

    it("forwards to all delegates", () => {
        const calls: string[] = [];
        const createDelegate = (name: string): BaseErrorListener => {
            const delegate = new BaseErrorListener();
            delegate.syntaxError = () => {
                calls.push(name);
            };

            return delegate;
        };

        const proxy = new ProxyErrorListener([createDelegate("first"), createDelegate("second")]);
        proxy.syntaxError(createParser(), null, 1, 1, "oops", null);

        expect(calls).toEqual(["first", "second"]);
    });

    it("forwards ambiguity reports", () => {
        const delegate = new BaseErrorListener();
        const spy = vi.fn();
        delegate.reportAmbiguity = spy;

        const proxy = new ProxyErrorListener([delegate]);
        proxy.reportAmbiguity(createParser(), null as never, 1, 2, true, undefined, null as never);

        expect(spy).toHaveBeenCalledOnce();
    });

    it("prints trace information", () => {
        const output: string[] = [];
        const spy = vi.spyOn(console, "log").mockImplementation((message: string) => {
            output.push(message);
        });

        try {
            const parser = createParser();
            const listener = new TraceListener(parser);
            const context = new (class extends ParserRuleContext {
                public override get ruleIndex(): number {
                    return 0;
                }
            })(null, -1);

            listener.enterEveryRule(context);
            listener.visitTerminal(new TerminalNode(tokens[0]));
            listener.exitEveryRule(context);
            listener.visitErrorNode(new TerminalNode(tokens[0]));

            expect(output[0]).toContain("enter   start");
            expect(output[1]).toContain("consume ");
            expect(output[2]).toContain("exit    start");
            expect(output).toHaveLength(3);
        } finally {
            spy.mockRestore();
        }
    });
});

describe("BailErrorStrategy", () => {
    it("wraps recovery in a cancellation error", () => {
        const strategy = new BailErrorStrategy();
        const exception = new InputMismatchException(createParser());

        expect(() => {
            strategy.recover(createParser(), exception);
        }).toThrow(ParseCancellationException);
    });

    it("reports a mismatched token as cancellation instead of recovering", () => {
        const strategy = new BailErrorStrategy();

        expect(() => {
            strategy.recoverInline(createParser());
        }).toThrow(ParseCancellationException);
    });

    it("does nothing when syncing", () => {
        expect(() => {
            new BailErrorStrategy().sync(createParser());
        }).not.toThrow();
    });
});
