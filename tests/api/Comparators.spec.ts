/*
 * Copyright (c) The ANTLR Project. All rights reserved.
 * Use of this file is governed by the BSD 3-clause license that
 * can be found in the LICENSE.txt file in the project root.
 */

import { describe, expect, it } from "vitest";

import {
    ATNConfig, BasicState, CommonToken, DefaultEqualityComparator, DoubleDict, DFAState, EmptyPredictionContext,
    ObjectEqualityComparator, PredictionContext, SingletonPredictionContext, isWritableToken,
} from "../../src/index.js";
import { DFAStateEqualityComparator } from "../../src/dfa/DFAStateEqualityComparator.js";

describe("DefaultEqualityComparator", () => {
    it("compares primitives by value", () => {
        const comparator = DefaultEqualityComparator.instance;

        expect(comparator.equals(1, 1)).toBe(true);
        expect(comparator.equals(1, 2)).toBe(false);
        expect(comparator.equals("a", "a")).toBe(true);
        expect(comparator.equals("a", "b")).toBe(false);
        expect(comparator.equals(1, "1")).toBe(false);
    });

    it("handles absent values", () => {
        const comparator = DefaultEqualityComparator.instance;

        expect(comparator.hashCode(null)).toBe(0);
        expect(comparator.hashCode(undefined)).toBe(0);
        expect(comparator.equals(null, null)).toBe(true);
        expect(comparator.equals(null, undefined)).toBe(true);
        expect(comparator.equals(null, 1)).toBe(false);
    });

    it("falls back to the object protocol", () => {
        const comparator = DefaultEqualityComparator.instance;
        const first = new SingletonPredictionContext(EmptyPredictionContext.instance, 1);
        const second = new SingletonPredictionContext(EmptyPredictionContext.instance, 1);

        expect(comparator.hashCode(first)).toBe(first.hashCode());
        expect(comparator.equals(first, second)).toBe(true);
        expect(comparator.equals(first, new SingletonPredictionContext(EmptyPredictionContext.instance, 2)))
            .toBe(false);
    });
});

describe("ObjectEqualityComparator", () => {
    it("uses the object hashCode and equals", () => {
        const comparator = ObjectEqualityComparator.instance;
        const context: PredictionContext = new SingletonPredictionContext(EmptyPredictionContext.instance, 3);

        expect(comparator.hashCode(context)).toBe(context.hashCode());
        expect(comparator.equals(context, context)).toBe(true);
        expect(comparator.equals({ hashCode: () => {
            return 1;
        }, equals: (other: unknown) => {
            return (other as { id?: number }).id === 1;
        }, id: 1 } as never, { id: 1 } as never)).toBe(true);
    });

    it("handles absent values", () => {
        const comparator = ObjectEqualityComparator.instance;

        expect(comparator.hashCode(null)).toBe(0);
        expect(comparator.equals(null, null)).toBe(true);
        expect(comparator.equals(null, new BasicState())).toBe(false);
    });
});

describe("DFAStateEqualityComparator", () => {
    /**
     * Creates a DFA state with a single config for the given state and alt.
     *
     * @param stateNumber The number of the ATN state the config belongs to.
     * @param alt The alternative of the config.
     *
     * @returns The DFA state.
     */
    const createState = (stateNumber: number, alt: number): DFAState => {
        const state = new BasicState();
        state.stateNumber = stateNumber;

        const dfaState = DFAState.fromState(1);
        dfaState.configs.add(ATNConfig.createWithContext(state, alt, EmptyPredictionContext.instance));

        return dfaState;
    };

    it("compares states by their config sets", () => {
        const comparator = DFAStateEqualityComparator.instance;
        const first = createState(1, 1);
        const second = createState(1, 1);

        expect(comparator.equals(first, second)).toBe(true);
        expect(comparator.hashCode(first)).toBe(comparator.hashCode(second));
        expect(comparator.equals(first, createState(1, 2))).toBe(false);
    });
});

describe("DoubleDict", () => {
    it("stores values under two keys", () => {
        const dict = new DoubleDict<PredictionContext, PredictionContext, string>();
        const a = new SingletonPredictionContext(EmptyPredictionContext.instance, 1);
        const b = new SingletonPredictionContext(EmptyPredictionContext.instance, 2);

        expect(dict.get(a, b)).toBeNull();

        dict.set(a, b, "merged");

        expect(dict.get(a, b)).toBe("merged");
        expect(dict.get(b, a)).toBeNull();
        expect(dict.get(a, a)).toBeNull();
    });
});

describe("isWritableToken", () => {
    it("detects tokens that can be written", () => {
        const token = CommonToken.fromType(1, "a");

        expect(isWritableToken(token)).toBe(true);
        expect(isWritableToken({ getText: () => {
            return "a";
        } })).toBe(false);
        expect(isWritableToken(null)).toBe(false);
        expect(isWritableToken("a")).toBe(false);
    });
});
