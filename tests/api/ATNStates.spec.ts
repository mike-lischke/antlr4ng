/*
 * Copyright (c) The ANTLR Project. All rights reserved.
 * Use of this file is governed by the BSD 3-clause license that
 * can be found in the LICENSE.txt file in the project root.
 */

import { describe, expect, it } from "vitest";

import {
    ATNState, AtomTransition, BasicBlockStartState, BasicState, BlockEndState, EpsilonTransition, LoopEndState,
    PlusBlockStartState, PlusLoopbackState, RuleStartState, RuleStopState, StarBlockStartState, StarLoopEntryState,
    StarLoopbackState, TokensStartState,
} from "../../src/index.js";

describe("ATN states", () => {
    it("reports its state type", () => {
        expect(BasicState.stateType).toBe(ATNState.BASIC);
        expect(RuleStartState.stateType).toBe(ATNState.RULE_START);
        expect(RuleStopState.stateType).toBe(ATNState.RULE_STOP);
        expect(BasicBlockStartState.stateType).toBe(ATNState.BLOCK_START);
        expect(PlusBlockStartState.stateType).toBe(ATNState.PLUS_BLOCK_START);
        expect(StarBlockStartState.stateType).toBe(ATNState.STAR_BLOCK_START);
        expect(TokensStartState.stateType).toBe(ATNState.TOKEN_START);
        expect(BlockEndState.stateType).toBe(ATNState.BLOCK_END);
        expect(StarLoopbackState.stateType).toBe(ATNState.STAR_LOOP_BACK);
        expect(StarLoopEntryState.stateType).toBe(ATNState.STAR_LOOP_ENTRY);
        expect(PlusLoopbackState.stateType).toBe(ATNState.PLUS_LOOP_BACK);
        expect(LoopEndState.stateType).toBe(ATNState.LOOP_END);
    });

    it("links loop states with their counterparts", () => {
        const blockStart = new PlusBlockStartState();
        const blockEnd = new BlockEndState();
        const loopBack = new PlusLoopbackState();
        const loopEnd = new LoopEndState();

        blockStart.endState = blockEnd;
        blockEnd.startState = blockStart;
        blockStart.loopBackState = loopBack;
        loopEnd.loopBackState = loopBack;

        expect(blockStart.endState).toBe(blockEnd);
        expect(blockEnd.startState).toBe(blockStart);
        expect(loopEnd.loopBackState).toBe(loopBack);
    });

    it("starts without transitions and rule index", () => {
        const state = new BasicState();

        expect(state.transitions).toHaveLength(0);
        expect(state.stateNumber).toBe(0);
        expect(state.ruleIndex).toBe(0);
        expect(state.epsilonOnlyTransitions).toBe(false);
        expect(state.nextTokenWithinRule).toBeUndefined();
    });

    it("compares states by their number", () => {
        const first = new BasicState();
        const second = new BasicState();

        expect(first.equals(second)).toBe(true);
        expect(first.hashCode()).toBe(second.hashCode());
        expect(first.toString()).toBe("0");

        second.stateNumber = 7;
        expect(first.equals(second)).toBe(false);
        expect(second.toString()).toBe("7");
    });

    it("keeps epsilon-only transitions flagged", () => {
        const state = new BasicState();
        const target = new BasicState();
        state.addTransition(new EpsilonTransition(target));

        expect(state.epsilonOnlyTransitions).toBe(true);

        state.addTransitionAtIndex(0, new EpsilonTransition(target));
        expect(state.transitions).toHaveLength(2);
    });

    it("drops the epsilon-only flag once a consuming transition is added", () => {
        const state = new BasicState();
        const target = new BasicState();
        state.addTransition(new EpsilonTransition(target));
        state.addTransition(new AtomTransition(target, 1));

        expect(state.epsilonOnlyTransitions).toBe(false);
    });

    it("replaces and removes transitions", () => {
        const state = new BasicState();
        const first = new EpsilonTransition(new BasicState());
        const second = new EpsilonTransition(new BasicState());
        state.addTransition(first);

        state.setTransition(0, second);
        expect(state.transitions[0]).toBe(second);

        expect(state.removeTransition(0)).toBe(second);
        expect(state.transitions).toHaveLength(0);
    });
});
