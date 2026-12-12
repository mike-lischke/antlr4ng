/*
 * Copyright (c) The ANTLR Project. All rights reserved.
 * Use of this file is governed by the BSD 3-clause license that
 * can be found in the LICENSE.txt file in the project root.
 */

import { describe, expect, it } from "vitest";

import {
    ATNConfig, ATNConfigSet, BasicState, EmptyPredictionContext, LexerActionExecutor, LexerATNConfig, LexerSkipAction,
    OrderedATNConfigSet, StarBlockStartState,
} from "../../src/index.js";

describe("ATNConfig", () => {
    it("starts without state that was carried over from another config", () => {
        const state = new BasicState();
        state.stateNumber = 1;

        const config = ATNConfig.createWithContext(state, 1, EmptyPredictionContext.instance);

        // A freshly created config must not inherit flags from a previous one (the factories used to leave these
        // fields `undefined`, which made equal config sets compare unequal).
        expect(config.reachesIntoOuterContext).toBe(false);
        expect(config.precedenceFilterSuppressed).toBe(false);
    });

    it("produces equal config sets regardless of how the configs were created", () => {
        const state = new BasicState();
        state.stateNumber = 1;

        const created = ATNConfig.createWithContext(state, 1, EmptyPredictionContext.instance);
        const derived = ATNConfig.createWithConfig(state, created);

        const createdSet = new ATNConfigSet();
        createdSet.add(created);

        const derivedSet = new ATNConfigSet();
        derivedSet.add(derived);

        expect(createdSet.dipsIntoOuterContext).toBe(false);
        expect(derivedSet.dipsIntoOuterContext).toBe(false);
        expect(createdSet.equals(derivedSet)).toBe(true);
    });
});

describe("LexerATNConfig", () => {
    it("only tracks non-greedy decisions for configs derived from another config", () => {
        const decisionState = new StarBlockStartState();
        decisionState.stateNumber = 1;
        decisionState.nonGreedy = true;

        // The from-scratch constructor in Java never sets passedThroughNonGreedyDecision, even for a non-greedy state.
        const created = LexerATNConfig.createWithContext(decisionState, 1, EmptyPredictionContext.instance);
        expect(created.passedThroughNonGreedyDecision).toBe(false);

        // Passing through the non-greedy decision state is recorded for derived configs.
        const derived = LexerATNConfig.createWithConfig(decisionState, created);
        expect(derived.passedThroughNonGreedyDecision).toBe(true);
    });

    it("keeps context, alt and semantic context when an action executor is added", () => {
        const startState = new BasicState();
        startState.stateNumber = 1;

        const config = LexerATNConfig.createWithContext(startState, 3, EmptyPredictionContext.instance);

        const target = new BasicState();
        target.stateNumber = 2;

        const executor = new LexerActionExecutor([LexerSkipAction.instance]);
        const derived = LexerATNConfig.createWithExecutor(config, target, executor);

        expect(derived.state).toBe(target);
        expect(derived.alt).toBe(config.alt);
        expect(derived.context).toBe(config.context);
        expect(derived.semanticContext).toBe(config.semanticContext);
        expect(derived.lexerActionExecutor).toBe(executor);
    });
});

describe("OrderedATNConfigSet", () => {
    /**
     * Creates a config for a state with the given number.
     *
     * @param stateNumber The number of the state the config belongs to.
     *
     * @returns The config.
     */
    const createConfig = (stateNumber: number): ATNConfig => {
        const state = new BasicState();
        state.stateNumber = stateNumber;

        return ATNConfig.createWithContext(state, 1, EmptyPredictionContext.instance);
    };

    it("keeps the insertion order of its configs", () => {
        const set = new OrderedATNConfigSet();
        set.add(createConfig(3));
        set.add(createConfig(1));
        set.add(createConfig(2));

        expect(Array.from(set).map((config) => {
            return config.state.stateNumber;
        })).toEqual([3, 1, 2]);
    });

    it("still drops duplicates", () => {
        const set = new OrderedATNConfigSet();
        set.add(createConfig(1));
        set.add(createConfig(1));

        expect(set.length).toBe(1);
    });
});
