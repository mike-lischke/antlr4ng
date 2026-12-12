/*
 * Copyright (c) The ANTLR Project. All rights reserved.
 * Use of this file is governed by the BSD 3-clause license that
 * can be found in the LICENSE.txt file in the project root.
 */

import { describe, expect, it } from "vitest";

import {
    ATNConfigSet, AmbiguityInfo, BitSet, ContextSensitivityInfo, DecisionInfo, LookaheadEventInfo,
    PredicateEvalInfo, SemanticContext,
} from "../../src/index.js";

/**
 * Creates the common fields of a decision event.
 *
 * @returns The event fields without the decision specific ones.
 */
const createEventBase = (): { configs: ATNConfigSet; input: never; startIndex: number; stopIndex: number;
    fullCtx: boolean; } => {
    return {
        configs: new ATNConfigSet(),

        // The events only store the stream, they never read it.
        input: {} as never,
        startIndex: 1,
        stopIndex: 2,
        fullCtx: false,
    };
};

describe("DecisionInfo", () => {
    it("starts without recorded events", () => {
        const info = new DecisionInfo(3);

        expect(info.decision).toBe(3);
        expect(info.invocations).toBe(0);
        expect(info.sllTotalLook).toBe(0);
        expect(info.llFallback).toBe(0);
        expect(info.contextSensitivities).toHaveLength(0);
        expect(info.errors).toHaveLength(0);
        expect(info.ambiguities).toHaveLength(0);
        expect(info.predicateEvals).toHaveLength(0);
    });

    it("prints its counters", () => {
        const info = new DecisionInfo(1);
        info.sllTotalLook = 5;
        info.sllATNTransitions = 2;
        info.sllDFATransitions = 3;
        info.llFallback = 1;
        info.llTotalLook = 7;
        info.llATNTransitions = 4;
        info.ambiguities.push({
            ...createEventBase(),
            decision: 1,
            ambigAlts: new BitSet(),
        });

        expect(info.toString()).toBe("{decision=1, contextSensitivities=0, errors=0, ambiguities=1, "
            + "sllLookahead=5, sllATNTransitions=2, sllDFATransitions=3, llFallback=1, llLookahead=7, "
            + "llATNTransitions=4}");
    });
});

describe("Decision events", () => {
    it("carry the position that is relevant for a decision", () => {
        const event: LookaheadEventInfo = { ...createEventBase(), decision: 2, predictedAlt: 3 };

        expect(event.decision).toBe(2);
        expect(event.predictedAlt).toBe(3);
        expect(event.startIndex).toBe(1);
        expect(event.stopIndex).toBe(2);
    });

    it("describe ambiguities with their alternative set", () => {
        const ambigAlts = new BitSet();
        ambigAlts.set(2);
        const event: AmbiguityInfo = { ...createEventBase(), decision: 0, ambigAlts };

        expect(event.ambigAlts).toBe(ambigAlts);
    });

    it("mark context sensitivities as full context", () => {
        const event: ContextSensitivityInfo = { ...createEventBase(), decision: 0, fullCtx: true };

        expect(event.fullCtx).toBe(true);
    });

    it("record the result of a predicate evaluation", () => {
        const event: PredicateEvalInfo = {
            ...createEventBase(),
            decision: 0,
            semctx: SemanticContext.NONE,
            predictedAlt: 1,
            evalResult: true,
        };

        expect(event.semctx).toBe(SemanticContext.NONE);
        expect(event.evalResult).toBe(true);
    });
});
