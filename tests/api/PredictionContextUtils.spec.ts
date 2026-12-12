/*
 * Copyright (c) The ANTLR Project. All rights reserved.
 * Use of this file is governed by the BSD 3-clause license that
 * can be found in the LICENSE.txt file in the project root.
 */

import { describe, expect, it } from "vitest";

import {
    ArrayPredictionContext, ATN, AtomTransition, BasicState, EmptyPredictionContext, EpsilonTransition, HashMap,
    ParserRuleContext, PredictionContext, PredictionContextCache, RuleStartState, RuleStopState, RuleTransition,
    SingletonPredictionContext, combineCommonParents, getCachedPredictionContext, merge, mergeRoot, mergeSingletons,
    predictionContextFromRuleContext,
} from "../../src/index.js";

const empty = EmptyPredictionContext.instance;

/**
 * Creates a singleton context pointing at the empty context.
 *
 * @param returnState The return state of the context.
 *
 * @returns The new context.
 */
const singleton = (returnState: number): SingletonPredictionContext => {
    return new SingletonPredictionContext(empty, returnState);
};

describe("Prediction context helpers", () => {
    it("returns the single context unchanged", () => {
        const context = singleton(1);

        expect(merge(context, context, true, null)).toBe(context);
        expect(merge(context, singleton(1), true, null)).toBe(context);
    });

    it("treats an empty context as wildcard for local merges", () => {
        const context = singleton(1);

        expect(merge(empty, context, true, null)).toBe(empty);
        expect(merge(context, empty, true, null)).toBe(empty);
    });

    it("keeps both stack tops for a full merge with an empty context", () => {
        const context = new SingletonPredictionContext(empty, 4);

        const merged = merge(context, empty, false, null);
        if (!(merged instanceof ArrayPredictionContext)) {
            throw new Error("Expected an array context.");
        }

        expect(merged.returnStates).toEqual([4, PredictionContext.EMPTY_RETURN_STATE]);
        expect(merged.parents).toEqual([empty, null]);
    });

    it("merges singletons with the same parent into an array", () => {
        const merged = merge(singleton(2), singleton(1), false, null);
        if (!(merged instanceof ArrayPredictionContext)) {
            throw new Error("Expected an array context.");
        }

        // The stack tops are kept in ascending order.
        expect(merged.returnStates).toEqual([1, 2]);
        expect(merged.parents).toEqual([empty, empty]);
    });

    it("merges the parents of singletons with the same stack top", () => {
        const a = new SingletonPredictionContext(singleton(1), 5);
        const b = new SingletonPredictionContext(singleton(2), 5);

        const merged = merge(a, b, false, null);
        if (!(merged instanceof SingletonPredictionContext)) {
            throw new Error("Expected a singleton context.");
        }

        expect(merged.returnState).toBe(5);
        expect(merged.parent).toBeInstanceOf(ArrayPredictionContext);
    });

    it("packs singletons with different stack tops into an array", () => {
        const a = new SingletonPredictionContext(singleton(1), 2);
        const b = new SingletonPredictionContext(singleton(2), 4);

        const merged = mergeSingletons(a, b, true, null);
        if (!(merged instanceof ArrayPredictionContext)) {
            throw new Error("Expected an array context.");
        }

        expect(merged.returnStates).toEqual([2, 4]);
        expect(merged.parents[0]).toBe(a.parent);
        expect(merged.parents[1]).toBe(b.parent);
    });

    it("reports no root merge for two unrelated singletons", () => {
        expect(mergeRoot(singleton(1), singleton(2), false)).toBeNull();
    });

    it("shares equal parents", () => {
        const first = singleton(1);
        const second = singleton(1);
        const parents: Array<PredictionContext | null> = [first, second, null];

        combineCommonParents(parents);

        expect(parents[0]).toBe(first);
        expect(parents[1]).toBe(first);
        expect(parents[2]).toBeNull();
    });

    it("looks up cached contexts", () => {
        const cache = new PredictionContextCache();
        const context = singleton(1);
        const visited = new HashMap<PredictionContext, PredictionContext>();

        const cached = cache.add(context);

        expect(getCachedPredictionContext(context, cache, visited)).toBe(cached);
        expect(visited.get(context)).toBe(cached);
        expect(getCachedPredictionContext(empty, cache, visited)).toBe(empty);
    });
});

describe("predictionContextFromRuleContext", () => {
    it("returns the empty context for the start rule", () => {
        const atn = new ATN(ATN.PARSER, 0);

        expect(predictionContextFromRuleContext(atn)).toBe(empty);
        expect(predictionContextFromRuleContext(atn, new ParserRuleContext(null, -1))).toBe(empty);
    });

    it("follows the invoking state of the context", () => {
        const atn = new ATN(ATN.PARSER, 0);
        const calleeStart = new RuleStartState();
        const calleeStop = new RuleStopState();
        const follow = new BasicState();
        const call = new BasicState();
        const start = new RuleStartState();

        atn.addState(start);
        atn.addState(call);
        atn.addState(follow);
        atn.addState(calleeStart);
        atn.addState(calleeStop);

        start.addTransition(new EpsilonTransition(call));
        call.addTransition(new RuleTransition(calleeStart, 1, 0, follow));
        follow.addTransition(new AtomTransition(calleeStop, 1));

        const parent = new ParserRuleContext(null, -1);
        const context = new ParserRuleContext(parent, call.stateNumber);

        const predictionContext = predictionContextFromRuleContext(atn, context);
        if (!(predictionContext instanceof SingletonPredictionContext)) {
            throw new Error("Expected a singleton context.");
        }

        expect(predictionContext.returnState).toBe(follow.stateNumber);
        expect(predictionContext.parent).toBe(empty);
    });
});
