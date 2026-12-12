/*
 * Copyright (c) The ANTLR Project. All rights reserved.
 * Use of this file is governed by the BSD 3-clause license that
 * can be found in the LICENSE.txt file in the project root.
 */

import { describe, expect, it } from "vitest";

import {
    ActionTransition, AtomTransition, BasicState, CodePointTransitions, EpsilonTransition, IntervalSet,
    NotSetTransition, PredicateTransition, PrecedencePredicateTransition, RangeTransition, RuleTransition,
    SetTransition, Transition, WildcardTransition,
} from "../../src/index.js";

const state = new BasicState();

describe("Character transitions", () => {
    it("matches a single atom", () => {
        const transition: Transition = new AtomTransition(state, 0x41);

        expect(transition.transitionType).toBe(Transition.ATOM);
        expect(transition.matches(0x41, 0, 0x10FFFF)).toBe(true);
        expect(transition.matches(0x42, 0, 0x10FFFF)).toBe(false);
        expect(transition.label).toEqual(IntervalSet.of(0x41, 0x41));
        expect(transition.isEpsilon).toBe(false);
    });

    it("matches a range", () => {
        const transition: Transition = new RangeTransition(state, 0x41, 0x5A);

        expect(transition.transitionType).toBe(Transition.RANGE);
        expect(transition.matches(0x41, 0, 0x10FFFF)).toBe(true);
        expect(transition.matches(0x50, 0, 0x10FFFF)).toBe(true);
        expect(transition.matches(0x5A, 0, 0x10FFFF)).toBe(true);
        expect(transition.matches(0x40, 0, 0x10FFFF)).toBe(false);
        expect(transition.matches(0x5B, 0, 0x10FFFF)).toBe(false);
        expect(transition.label).toEqual(IntervalSet.of(0x41, 0x5A));
    });

    it("matches members of a set", () => {
        const set = IntervalSet.of(1, 3);
        set.addOne(10);
        const transition: Transition = new SetTransition(state, set);

        expect(transition.transitionType).toBe(Transition.SET);
        expect(transition.matches(2, 0, 0x10FFFF)).toBe(true);
        expect(transition.matches(10, 0, 0x10FFFF)).toBe(true);
        expect(transition.matches(4, 0, 0x10FFFF)).toBe(false);
        expect(transition.label).toBe(set);
    });

    it("matches the complement of a set within the vocabulary", () => {
        const transition: Transition = new NotSetTransition(state, IntervalSet.of(1, 3));

        expect(transition.transitionType).toBe(Transition.NOT_SET);
        expect(transition.matches(2, 0, 0x10FFFF)).toBe(false);
        expect(transition.matches(4, 0, 0x10FFFF)).toBe(true);

        // Outside the vocabulary nothing matches, even though the symbol is not in the set.
        expect(transition.matches(4, 5, 0x10FFFF)).toBe(false);
        expect(transition.matches(1, 5, 0x10FFFF)).toBe(false);
    });

    it("matches any symbol within the vocabulary with a wildcard", () => {
        const transition: Transition = new WildcardTransition(state);

        expect(transition.transitionType).toBe(Transition.WILDCARD);
        expect(transition.matches(10, 5, 20)).toBe(true);
        expect(transition.matches(5, 5, 20)).toBe(true);
        expect(transition.matches(20, 5, 20)).toBe(true);
        expect(transition.matches(4, 5, 20)).toBe(false);
        expect(transition.matches(21, 5, 20)).toBe(false);
        expect(transition.label).toBeNull();
    });

    it("creates atom transitions for single code points and range transitions otherwise", () => {
        expect(CodePointTransitions.createWithCodePoint(state, 7)).toBeInstanceOf(AtomTransition);

        const single = CodePointTransitions.createWithCodePointRange(state, 7, 7);
        expect(single).toBeInstanceOf(AtomTransition);

        const range = CodePointTransitions.createWithCodePointRange(state, 7, 9);
        expect(range).toBeInstanceOf(RangeTransition);
    });
});

describe("Epsilon transitions", () => {
    it("does not consume input", () => {
        const epsilon = new EpsilonTransition(state);
        const transition: Transition = epsilon;

        expect(transition.transitionType).toBe(Transition.EPSILON);
        expect(transition.isEpsilon).toBe(true);
        expect(transition.matches(1, 0, 0x10FFFF)).toBe(false);
        expect(transition.label).toBeNull();
        expect(epsilon.outermostPrecedenceReturn).toBe(-1);
    });

    it("keeps the rule index of an outermost precedence return", () => {
        expect(new EpsilonTransition(state, 3).outermostPrecedenceReturn).toBe(3);
    });
});

describe("Rule transitions", () => {
    it("stores rule index, precedence and follow state", () => {
        const followState = new BasicState();
        const transition = new RuleTransition(state, 2, 1, followState);

        expect(transition.transitionType).toBe(Transition.RULE);
        expect(transition.isEpsilon).toBe(true);
        expect(transition.ruleIndex).toBe(2);
        expect(transition.precedence).toBe(1);
        expect(transition.followState).toBe(followState);
        expect(transition.target).toBe(state);
        expect(transition.matches(2, 0, 0x10FFFF)).toBe(false);
    });
});

describe("Predicate transitions", () => {
    it("exposes the predicate expression", () => {
        const transition = new PredicateTransition(state, 4, 5, true);

        expect(transition.transitionType).toBe(Transition.PREDICATE);
        expect(transition.isEpsilon).toBe(true);
        expect(transition.getPredicate().ruleIndex).toBe(4);
        expect(transition.getPredicate().predIndex).toBe(5);
        expect(transition.getPredicate().isCtxDependent).toBe(true);
        expect(transition.matches(1, 0, 0x10FFFF)).toBe(false);
    });

    it("exposes a precedence predicate", () => {
        const transition = new PrecedencePredicateTransition(state, 7);

        expect(transition.transitionType).toBe(Transition.PRECEDENCE);
        expect(transition.isEpsilon).toBe(true);
        expect(transition.precedence).toBe(7);
        expect(transition.getPredicate().precedence).toBe(7);
        expect(transition.matches(1, 0, 0x10FFFF)).toBe(false);
    });
});

describe("Action transitions", () => {
    it("stores the action position", () => {
        const transition = new ActionTransition(state, 3, 5, true);

        expect(transition.transitionType).toBe(Transition.ACTION);
        expect(transition.isEpsilon).toBe(true);
        expect(transition.ruleIndex).toBe(3);
        expect(transition.actionIndex).toBe(5);
        expect(transition.isCtxDependent).toBe(true);
        expect(transition.matches(1, 0, 0x10FFFF)).toBe(false);
    });

    it("uses -1 as index for actions without a position", () => {
        const transition = new ActionTransition(state, 3);
        expect(transition.actionIndex).toBe(-1);
        expect(transition.isCtxDependent).toBe(false);
    });
});
