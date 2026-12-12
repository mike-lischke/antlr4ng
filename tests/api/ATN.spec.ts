/*
 * Copyright (c) The ANTLR Project. All rights reserved.
 * Use of this file is governed by the BSD 3-clause license that
 * can be found in the LICENSE.txt file in the project root.
 */

import { describe, expect, it } from "vitest";

import {
    ATN, AtomTransition, BasicBlockStartState, BasicState, EpsilonTransition, IntervalSet, ParserRuleContext,
    RuleStartState, RuleStopState, RuleTransition, Token,
} from "../../src/index.js";

/** The states of the built test ATN, in the order they are added to it. */
interface RuleATN {
    atn: ATN;
    start: RuleStartState;
    call: BasicState;
    follow: BasicState;
    stop: RuleStopState;
    calleeStart: RuleStartState;
    calleeStop: RuleStopState;
}

/**
 * Builds a parser ATN with two rules:
 *
 * ```
 * rule0: call rule1 then match token 3;   rule1: (empty)
 * ```
 *
 * @returns The ATN and the states of both rules.
 */
const createRuleATN = (): RuleATN => {
    const atn = new ATN(ATN.PARSER, 10);

    const start = new RuleStartState();
    const call = new BasicState();
    const follow = new BasicState();
    const stop = new RuleStopState();
    const calleeStart = new RuleStartState();
    const calleeStop = new RuleStopState();

    atn.addState(start);
    atn.addState(call);
    atn.addState(follow);
    atn.addState(stop);
    atn.addState(calleeStart);
    atn.addState(calleeStop);

    atn.ruleToStartState[0] = start;
    atn.ruleToStopState[0] = stop;
    atn.ruleToStartState[1] = calleeStart;
    atn.ruleToStopState[1] = calleeStop;

    start.addTransition(new EpsilonTransition(call));
    call.addTransition(new RuleTransition(calleeStart, 1, 0, follow));
    follow.addTransition(new AtomTransition(stop, 3));
    calleeStart.addTransition(new EpsilonTransition(calleeStop));

    return { atn, start, call, follow, stop, calleeStart, calleeStop };
};

describe("ATN", () => {
    it("stores the grammar type and the vocabulary size", () => {
        const atn = new ATN(ATN.LEXER, 42);

        expect(atn.grammarType).toBe(ATN.LEXER);
        expect(atn.maxTokenType).toBe(42);
        expect(ATN.INVALID_ALT_NUMBER).toBe(0);
    });

    it("numbers states in the order they are added", () => {
        const atn = new ATN(ATN.PARSER, 0);
        const first = new BasicState();
        const second = new BasicState();

        atn.addState(first);
        atn.addState(null);
        atn.addState(second);

        expect(first.stateNumber).toBe(0);
        expect(second.stateNumber).toBe(2);
        expect(atn.states).toHaveLength(3);
        expect(atn.states[1]).toBeNull();
        expect(atn.getState(2)).toBe(second);
    });

    it("frees removed states without shifting the others", () => {
        const { atn, call, follow } = createRuleATN();

        atn.removeState(call);

        expect(atn.states[call.stateNumber]).toBeNull();
        expect(atn.getState(follow.stateNumber)).toBe(follow);
        expect(() => {
            return atn.getState(call.stateNumber);
        }).toThrow(/Invalid ATN state number 1/);
    });

    it("throws when a rule has no start or stop state", () => {
        const { atn } = createRuleATN();

        expect(atn.getRuleStartState(0)).toBe(atn.ruleToStartState[0]);
        expect(atn.getRuleStopState(1)).toBe(atn.ruleToStopState[1]);
        expect(() => {
            return atn.getRuleStartState(7);
        }).toThrow(/No start state for rule 7/);
        expect(() => {
            return atn.getRuleStopState(7);
        }).toThrow(/No stop state for rule 7/);
    });

    it("assigns decision numbers in the order they are defined", () => {
        const atn = new ATN(ATN.PARSER, 0);
        const first = new BasicBlockStartState();
        const second = new BasicBlockStartState();

        expect(atn.getDecisionState(0)).toBeNull();

        expect(atn.defineDecisionState(first)).toBe(0);
        expect(atn.defineDecisionState(second)).toBe(1);
        expect(first.decision).toBe(0);
        expect(second.decision).toBe(1);
        expect(atn.getNumberOfDecisions()).toBe(2);
        expect(atn.getDecisionState(1)).toBe(second);
    });

    it("caches the lookahead that stays within the rule", () => {
        const { atn, start, follow } = createRuleATN();

        const lookahead = atn.nextTokens(start);

        // The first symbol of rule 0 is the one that follows the rule call in rule 1.
        expect(lookahead).toEqual(IntervalSet.of(3, 3));
        expect(atn.nextTokens(start)).toBe(lookahead);
        expect(start.nextTokenWithinRule).toBe(lookahead);
        expect(atn.nextTokens(follow)).toEqual(IntervalSet.of(3, 3));
    });

    it("reports the rule end as epsilon lookahead", () => {
        const { atn, calleeStop } = createRuleATN();

        expect(atn.nextTokens(calleeStop)).toEqual(IntervalSet.of(Token.EPSILON, Token.EPSILON));
    });

    it("does not cache the lookahead computed with a context", () => {
        const { atn, follow } = createRuleATN();
        const context = new ParserRuleContext(null, -1);

        const withContext = atn.nextTokens(follow, context);

        expect(withContext).toEqual(IntervalSet.of(3, 3));
        expect(atn.nextTokens(follow, context)).not.toBe(withContext);
        expect(follow.nextTokenWithinRule).toBeUndefined();
    });

    it("computes the expected tokens after a state", () => {
        const { atn, follow, stop } = createRuleATN();

        expect(atn.getExpectedTokens(follow.stateNumber, null)).toEqual(IntervalSet.of(3, 3));

        // The stop state of the outermost rule can only be followed by the end of the input.
        expect(atn.getExpectedTokens(stop.stateNumber, null)).toEqual(IntervalSet.of(Token.EOF, Token.EOF));

        expect(() => {
            return atn.getExpectedTokens(99, null);
        }).toThrow(/Invalid state number/);
    });

    it("walks up the context to collect the expected tokens", () => {
        const { atn, call, calleeStop } = createRuleATN();
        const context = new ParserRuleContext(null, call.stateNumber);

        expect(atn.getExpectedTokens(calleeStop.stateNumber, context)).toEqual(IntervalSet.of(3, 3));
    });

    it("rejects an invoking state without a rule transition", () => {
        const { atn, follow, calleeStop } = createRuleATN();
        const context = new ParserRuleContext(null, follow.stateNumber);

        expect(() => {
            return atn.getExpectedTokens(calleeStop.stateNumber, context);
        }).toThrow(/Expected a rule transition/);
    });
});
