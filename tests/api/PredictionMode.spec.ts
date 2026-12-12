/*
 * Copyright (c) The ANTLR Project. All rights reserved.
 * Use of this file is governed by the BSD 3-clause license that
 * can be found in the LICENSE.txt file in the project root.
 */

import { describe, expect, it } from "vitest";

import {
    ATN, ATNConfig, ATNConfigSet, AtomTransition, BasicBlockStartState, BasicState, BitSet, BlockEndState,
    EmptyPredictionContext, EpsilonTransition, IntervalSet, LL1Analyzer, PredictionMode, Token,
} from "../../src/index.js";

/** The states of the decision ATN. */
interface DecisionATN {
    atn: ATN;
    decision: BasicBlockStartState;
    alternativeStarts: BasicState[];
}

/**
 * Creates a bit set with the given bits set.
 *
 * @param values The bit indices to set.
 *
 * @returns The bit set.
 */
const bits = (...values: number[]): BitSet => {
    const result = new BitSet();
    for (const value of values) {
        result.set(value);
    }

    return result;
};

/**
 * Builds a parser ATN whose decision state has one alternative for each given token:
 *
 * ```
 * decision -epsilon-> altStart -epsilon-> mid -token-> blockEnd
 * ```
 *
 * @param tokens The token types matched by the alternatives.
 *
 * @returns The ATN and the states of the decision.
 */
const createDecisionATN = (tokens: number[]): DecisionATN => {
    const atn = new ATN(ATN.PARSER, 10);
    const decision = new BasicBlockStartState();
    const blockEnd = new BlockEndState();
    const alternativeStarts: BasicState[] = [];

    atn.addState(decision);
    atn.defineDecisionState(decision);

    for (const token of tokens) {
        const altStart = new BasicState();
        const mid = new BasicState();
        atn.addState(altStart);
        atn.addState(mid);
        decision.addTransition(new EpsilonTransition(altStart));
        altStart.addTransition(new EpsilonTransition(mid));
        mid.addTransition(new AtomTransition(blockEnd, token));
        alternativeStarts.push(altStart);
    }

    atn.addState(blockEnd);
    blockEnd.startState = decision;

    return { atn, decision, alternativeStarts };
};

/**
 * Creates a config for a state.
 *
 * @param stateNumber The number of the state the config belongs to.
 * @param alt The alternative of the config.
 *
 * @returns The config.
 */
const createConfig = (stateNumber: number, alt: number): ATNConfig => {
    const state = new BasicState();
    state.stateNumber = stateNumber;

    return ATNConfig.createWithContext(state, alt, EmptyPredictionContext.instance);
};

describe("PredictionMode", () => {
    it("unions the alt subsets", () => {
        const union = PredictionMode.getAlts([bits(1, 2), bits(1, 3)]);

        expect(union.toString()).toBe("{1, 2, 3}");
        expect(PredictionMode.getUniqueAlt([bits(1, 2), bits(1, 3)])).toBe(ATN.INVALID_ALT_NUMBER);
        expect(PredictionMode.getUniqueAlt([bits(2), bits(2)])).toBe(2);
    });

    it("detects conflicting and non-conflicting subsets", () => {
        const conflict = [bits(1, 2), bits(1, 3)];
        const resolved = [bits(1, 2), bits(1)];

        expect(PredictionMode.hasConflictingAltSet(conflict)).toBe(true);
        expect(PredictionMode.hasNonConflictingAltSet(conflict)).toBe(false);
        expect(PredictionMode.allSubsetsConflict(conflict)).toBe(true);

        expect(PredictionMode.hasNonConflictingAltSet(resolved)).toBe(true);
        expect(PredictionMode.allSubsetsConflict(resolved)).toBe(false);
    });

    it("compares the subsets themselves", () => {
        const subset = bits(1);

        expect(PredictionMode.allSubsetsEqual([subset, subset])).toBe(true);
        expect(PredictionMode.allSubsetsEqual([subset, bits(1)])).toBe(false);
    });

    it("resolves to the single viable alternative", () => {
        expect(PredictionMode.resolvesToJustOneViableAlt([bits(1, 2), bits(1, 3)])).toBe(1);
        expect(PredictionMode.getSingleViableAlt([bits(2, 5), bits(2)])).toBe(2);
        expect(PredictionMode.getSingleViableAlt([bits(1), bits(2)])).toBe(ATN.INVALID_ALT_NUMBER);
    });

    it("collects the alt subsets per state", () => {
        const set = new ATNConfigSet();
        set.add(createConfig(1, 1));
        set.add(createConfig(1, 2));
        set.add(createConfig(2, 3));

        const subsets = PredictionMode.getConflictingAltSubsets(set);

        expect(subsets).toHaveLength(2);
        expect(subsets[0].toString()).toBe("{1, 2}");
        expect(subsets[1].toString()).toBe("{3}");
    });

    it("knows states that are associated with a single alt", () => {
        const ambiguous = new ATNConfigSet();
        ambiguous.add(createConfig(1, 1));
        ambiguous.add(createConfig(1, 2));

        const unambiguous = new ATNConfigSet();
        unambiguous.add(createConfig(1, 1));
        unambiguous.add(createConfig(2, 2));

        expect(PredictionMode.hasStateAssociatedWithOneAlt(ambiguous)).toBe(false);
        expect(PredictionMode.hasStateAssociatedWithOneAlt(unambiguous)).toBe(true);
    });
});

describe("LL1Analyzer", () => {
    it("computes the lookahead of each decision alternative", () => {
        const { atn, decision } = createDecisionATN([1, 2]);
        const lookahead = new LL1Analyzer(atn).getDecisionLookahead(decision);

        expect(lookahead).toHaveLength(2);
        expect(lookahead[0]).toEqual(IntervalSet.of(1, 1));
        expect(lookahead[1]).toEqual(IntervalSet.of(2, 2));
    });

    it("collects the lookahead of all alternatives", () => {
        const { atn, decision } = createDecisionATN([1, 2]);

        const lookahead = new LL1Analyzer(atn).look(decision);

        expect(lookahead).toEqual(IntervalSet.of(1, 2));
    });

    it("reports epsilon when the look stops inside the rule", () => {
        const { atn, alternativeStarts } = createDecisionATN([1]);
        const mid = alternativeStarts[0].transitions[0].target;

        const lookahead = new LL1Analyzer(atn).look(alternativeStarts[0], mid);

        expect(lookahead).toEqual(IntervalSet.of(Token.EPSILON, Token.EPSILON));
    });
});
