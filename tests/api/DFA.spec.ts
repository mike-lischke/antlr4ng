/*
 * Copyright (c) The ANTLR Project. All rights reserved.
 * Use of this file is governed by the BSD 3-clause license that
 * can be found in the LICENSE.txt file in the project root.
 */

import { describe, expect, it, vi } from "vitest";

import {
    ATNConfig, ATNConfigSet, ATNState, BasicState, DFA, DFASerializer, DFAState, EmptyPredictionContext,
    EpsilonTransition, IntervalSet, LexerDFASerializer, RuleStartState, RuntimeMetaData, StarLoopEntryState, Vocabulary,
} from "../../src/index.js";

/**
 * Creates a config set with a single config for the given state number and alternative.
 *
 * @param stateNumber The number of the ATN state the config refers to.
 * @param alt The alternative of the config.
 *
 * @returns The config set.
 */
const createConfigs = (stateNumber: number, alt = 1): ATNConfigSet => {
    const state = new BasicState();
    state.stateNumber = stateNumber;

    const set = new ATNConfigSet();
    set.add(ATNConfig.createWithContext(state, alt, EmptyPredictionContext.instance));

    return set;
};

describe("ATNState", () => {
    it("identifies itself by its state number", () => {
        const a = new BasicState();
        const b = new BasicState();
        a.stateNumber = 3;
        b.stateNumber = 3;

        expect(a.equals(b)).toBe(true);
        expect(a.hashCode()).toBe(b.hashCode());
        expect(a.equals(new BasicState())).toBe(false);
        expect(a.toString()).toBe("3");
    });

    it("manages its transitions", () => {
        const state = new BasicState();
        const target = new BasicState();
        const first = new EpsilonTransition(target);
        const second = new EpsilonTransition(state);

        state.addTransition(first);
        state.addTransitionAtIndex(0, second);
        expect(state.transitions).toEqual([second, first]);

        state.setTransition(0, first);
        expect(state.transitions).toEqual([first, first]);

        expect(state.removeTransition(0)).toBe(first);
        expect(state.transitions).toEqual([first]);

        // Adding only epsilon transitions marks the state accordingly.
        expect(state.epsilonOnlyTransitions).toBe(true);
    });

    it("has a state type per subclass", () => {
        expect(BasicState.stateType).toBe(ATNState.BASIC);
        expect(RuleStartState.stateType).toBe(ATNState.RULE_START);
        expect(StarLoopEntryState.stateType).toBe(ATNState.STAR_LOOP_ENTRY);
    });
});

describe("DFAState", () => {
    it("compares by its configuration set", () => {
        const a = DFAState.fromConfigs(createConfigs(1));
        const b = DFAState.fromConfigs(createConfigs(1));
        const c = DFAState.fromConfigs(createConfigs(2));

        expect(DFAState.equals(a, b)).toBe(true);
        expect(DFAState.hashCode(a)).toBe(DFAState.hashCode(b));
        expect(DFAState.equals(a, c)).toBe(false);
    });

    it("reports the alternatives of its configs", () => {
        expect(DFAState.fromState(0).getAltSet()).toBeNull();

        const set = new ATNConfigSet();
        const state = new BasicState();
        state.stateNumber = 1;
        set.add(ATNConfig.createWithContext(state, 1, EmptyPredictionContext.instance));
        set.add(ATNConfig.createWithContext(state, 2, EmptyPredictionContext.instance));

        expect(DFAState.fromConfigs(set).getAltSet()).toEqual(new Set([1, 2]));
    });

    it("prints its number, configs and prediction", () => {
        const dfaState = DFAState.fromConfigs(createConfigs(1));
        dfaState.stateNumber = 5;
        dfaState.isAcceptState = true;
        dfaState.prediction = 2;

        expect(dfaState.toString()).toBe("5:" + dfaState.configs.toString() + "=>2");
    });
});

describe("DFA", () => {
    const createDecisionState = (): StarLoopEntryState => {
        const state = new StarLoopEntryState();
        state.stateNumber = 0;

        return state;
    };

    it("numbers the states it stores", () => {
        const dfa = new DFA(createDecisionState(), 3);
        const first = DFAState.fromConfigs(createConfigs(1));
        const second = DFAState.fromConfigs(createConfigs(2));

        dfa.addState(first);
        dfa.addState(second);

        expect(dfa.decision).toBe(3);
        expect(first.stateNumber).toBe(0);
        expect(second.stateNumber).toBe(1);
        expect(dfa.getStates()).toEqual([first, second]);
        expect([...dfa]).toEqual([first, second]);
    });

    it("finds an existing state for a configuration set", () => {
        const dfa = new DFA(createDecisionState(), 0);
        const state = DFAState.fromConfigs(createConfigs(1));
        dfa.addState(state);

        expect(dfa.getStateForConfigs(createConfigs(1))).toBe(state);
        expect(dfa.getStateForConfigs(createConfigs(2))).toBeNull();
        expect(dfa.getState(state)).toBe(state);
    });

    it("keeps states with colliding hashes apart", () => {
        const dfa = new DFA(createDecisionState(), 0);

        // Different configuration sets must never share a state, even if their hash codes collide.
        for (let i = 0; i < 20; i++) {
            dfa.addState(DFAState.fromConfigs(createConfigs(i)));
        }

        expect(dfa.getStates()).toHaveLength(20);
        for (let i = 0; i < 20; i++) {
            const state = dfa.getStateForConfigs(createConfigs(i));
            expect(state).not.toBeNull();
            expect(state!.configs.equals(createConfigs(i))).toBe(true);
        }
    });

    it("is only a precedence DFA for precedence decisions", () => {
        const state = createDecisionState();

        const dfa = new DFA(state, 0);
        expect(dfa.isPrecedenceDfa).toBe(false);
        expect(() => {
            dfa.getPrecedenceStartState(0);
        }).toThrow(/Only precedence DFAs/);

        state.precedenceRuleDecision = true;
        const precedenceDfa = new DFA(state, 0);
        expect(precedenceDfa.isPrecedenceDfa).toBe(true);
        expect(precedenceDfa.getPrecedenceStartState(0)).toBeUndefined();

        const startState = DFAState.fromConfigs(createConfigs(1));
        precedenceDfa.setPrecedenceStartState(0, startState);
        expect(precedenceDfa.getPrecedenceStartState(0)).toBe(startState);
    });

    it("prints the edges of a precedence DFA", () => {
        const state = createDecisionState();
        state.precedenceRuleDecision = true;

        const dfa = new DFA(state, 0);
        const target = DFAState.fromConfigs(createConfigs(1));
        const other = DFAState.fromConfigs(createConfigs(2));
        dfa.addState(target);
        dfa.addState(other);
        dfa.setPrecedenceStartState(0, target);

        // Only states in the DFA with an edge are printed, and only precedence DFAs have an s0.
        target.edges[1] = other;

        expect(dfa.toString()).toContain("s0");
        expect(typeof dfa.toLexerString()).toBe("string");
    });

    it("uses the lexer specific serializer", () => {
        const state = createDecisionState();
        state.precedenceRuleDecision = true;

        const dfa = new DFA(state, 0);
        const target = DFAState.fromConfigs(createConfigs(1));
        const other = DFAState.fromConfigs(createConfigs(2));
        dfa.addState(target);
        dfa.addState(other);
        dfa.setPrecedenceStartState(0, target);
        target.edges[1] = other;

        const serializer = new LexerDFASerializer(dfa);
        expect(serializer.toString()).toContain("s0");
    });
});

describe("DFASerializer", () => {
    /**
     * Creates a precedence DFA, the only kind that has a start state.
     *
     * @returns The DFA with a precedence start state.
     */
    const createPrecedenceDFA = (): DFA => {
        const state = new StarLoopEntryState();
        state.stateNumber = 0;
        state.precedenceRuleDecision = true;

        const dfa = new DFA(state, 0);
        dfa.setPrecedenceStartState(0, DFAState.fromConfigs(createConfigs(1)));

        return dfa;
    };

    /**
     * Looks up the start state of a precedence DFA.
     *
     * @param dfa The DFA to inspect.
     *
     * @returns The start state.
     */
    const getStartState = (dfa: DFA): DFAState => {
        const start = dfa.getPrecedenceStartState(0);
        if (!start) {
            throw new Error("Expected a precedence start state.");
        }

        return start;
    };

    it("prints nothing without a start state", () => {
        const state = new StarLoopEntryState();
        state.stateNumber = 0;

        const dfa = new DFA(state, 0);
        const source = DFAState.fromConfigs(createConfigs(1));
        dfa.addState(source);
        source.edges[1] = DFAState.fromConfigs(createConfigs(2));

        expect(new DFASerializer(dfa, Vocabulary.EMPTY_VOCABULARY).toString()).toBe("");
        expect(getStartState(createPrecedenceDFA())).toBeInstanceOf(DFAState);
    });

    it("prints the edges with their vocabulary labels", () => {
        const dfa = createPrecedenceDFA();
        const source = DFAState.fromConfigs(createConfigs(1));
        const target = DFAState.fromConfigs(createConfigs(2));
        dfa.addState(source);
        dfa.addState(target);
        // Edge indices are token types, and the serializer shifts them by one for the vocabulary lookup.
        source.edges[2] = target;

        const serializer = new DFASerializer(dfa, new Vocabulary([null, "'a'"], [null, "A"], null));

        expect(serializer.toString()).toBe("s0-'a'->s1\n");
    });

    it("marks accepting and context sensitive states", () => {
        const dfa = createPrecedenceDFA();
        const source = DFAState.fromConfigs(createConfigs(1));
        const target = DFAState.fromConfigs(createConfigs(2));
        source.isAcceptState = true;
        source.prediction = 2;
        source.requiresFullContext = true;
        dfa.addState(source);
        dfa.addState(target);
        source.edges[2] = target;

        const serializer = new DFASerializer(dfa, new Vocabulary([null, "'a'"], [null, "A"], null));

        expect(serializer.toString()).toBe(":s0^=>2-'a'->s1\n");
    });
});

describe("RuntimeMetaData", () => {
    it("reports the runtime version", () => {
        expect(RuntimeMetaData.getRuntimeVersion()).toMatch(/^\d+\.\d+(\.\d+)?/);
    });

    it("reduces a version to major and minor", () => {
        expect(RuntimeMetaData.getMajorMinorVersion("4.13.1")).toBe("4.13");
        expect(RuntimeMetaData.getMajorMinorVersion("4.13")).toBe("4.13");
    });

    it("reports version mismatches on the console", () => {
        const version = RuntimeMetaData.getRuntimeVersion();
        const majorMinor = RuntimeMetaData.getMajorMinorVersion(version);
        const spy = vi.spyOn(console, "error").mockImplementation(() => {
            // Swallow the message, only the call matters.
        });

        try {
            RuntimeMetaData.checkVersion(majorMinor, version);
            expect(spy).not.toHaveBeenCalled();

            RuntimeMetaData.checkVersion("1.2.3", version);
            expect(spy).toHaveBeenCalledOnce();
        } finally {
            spy.mockRestore();
        }
    });
});

describe("IntervalSet helper", () => {
    it("is available for transition labels", () => {
        expect(IntervalSet.of(1, 3).length).toBe(3);
    });
});
