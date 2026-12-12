/*
 * Copyright (c) The ANTLR Project. All rights reserved.
 * Use of this file is governed by the BSD 3-clause license that
 * can be found in the LICENSE.txt file in the project root.
 */

import { describe, expect, it } from "vitest";

import {
    ArrayPredictionContext, EmptyPredictionContext, PredictionContext, PredictionContextCache,
    SingletonPredictionContext, createSingletonPredictionContext,
} from "../../src/index.js";

describe("EmptyPredictionContext", () => {
    it("is a single node without a parent", () => {
        const context: PredictionContext = EmptyPredictionContext.instance;

        expect(context.isEmpty()).toBe(true);
        expect(context.hasEmptyPath()).toBe(true);
        expect(context.length).toBe(1);
        expect(context.getParent(0)).toBeNull();
        expect(context.getReturnState(0)).toBe(PredictionContext.EMPTY_RETURN_STATE);
        expect(context.toString()).toBe("$");
    });

    it("only equals itself", () => {
        const context = EmptyPredictionContext.instance;

        expect(context.equals(EmptyPredictionContext.instance)).toBe(true);
        expect(context.equals(new EmptyPredictionContext())).toBe(false);
        expect(context.equals(createSingletonPredictionContext(undefined, 1))).toBe(false);
    });
});

describe("SingletonPredictionContext", () => {
    it("stores the return state and the parent", () => {
        const parent = EmptyPredictionContext.instance;
        const context = createSingletonPredictionContext(parent, 42);

        expect(context).toBeInstanceOf(SingletonPredictionContext);
        expect(context.isEmpty()).toBe(false);
        expect(context.hasEmptyPath()).toBe(false);
        expect(context.length).toBe(1);
        expect(context.getReturnState(0)).toBe(42);
        expect(context.getParent(0)).toBe(parent);
    });

    it("treats a missing parent as the end of the stack", () => {
        const context = createSingletonPredictionContext(undefined, 42);

        expect(context.getParent(0)).toBeNull();
        // A return state without a parent is the empty path, which is what the lexer checks.
        expect(context.hasEmptyPath()).toBe(false);
        expect(context.toString()).toBe("42");
    });

    it("compares by return state and parent", () => {
        const parent = EmptyPredictionContext.instance;
        const a = createSingletonPredictionContext(parent, 1);
        const b = createSingletonPredictionContext(parent, 1);
        const c = createSingletonPredictionContext(parent, 2);
        const d = createSingletonPredictionContext(undefined, 1);

        expect(a.equals(b)).toBe(true);
        expect(a.hashCode()).toBe(b.hashCode());
        expect(a.equals(c)).toBe(false);
        expect(a.equals(d)).toBe(false);
        expect(a.equals(EmptyPredictionContext.instance)).toBe(false);
    });

    it("prints the stack", () => {
        const parent = createSingletonPredictionContext(EmptyPredictionContext.instance, 2);
        const context = createSingletonPredictionContext(parent, 1);

        expect(context.toString()).toBe("1 2 $");
    });
});

describe("ArrayPredictionContext", () => {
    it("stores several return states with their parents", () => {
        const parent = EmptyPredictionContext.instance;
        const context = new ArrayPredictionContext([parent, null], [1, PredictionContext.EMPTY_RETURN_STATE]);

        expect(context.isEmpty()).toBe(false);
        expect(context.length).toBe(2);
        expect(context.getReturnState(0)).toBe(1);
        expect(context.getReturnState(1)).toBe(PredictionContext.EMPTY_RETURN_STATE);
        expect(context.getParent(0)).toBe(parent);
        expect(context.getParent(1)).toBeNull();
    });

    it("is empty when it only contains the empty return state", () => {
        const context = new ArrayPredictionContext([null], [PredictionContext.EMPTY_RETURN_STATE]);

        expect(context.isEmpty()).toBe(true);
        expect(context.toString()).toBe("[]");
    });

    it("compares by parents and return states", () => {
        const parent = EmptyPredictionContext.instance;
        const a = new ArrayPredictionContext([parent, null], [1, PredictionContext.EMPTY_RETURN_STATE]);
        const b = new ArrayPredictionContext([parent, null], [1, PredictionContext.EMPTY_RETURN_STATE]);
        const c = new ArrayPredictionContext([parent], [1]);

        expect(a.equals(b)).toBe(true);
        expect(a.hashCode()).toBe(b.hashCode());
        expect(a.equals(c)).toBe(false);
        expect(a.equals(EmptyPredictionContext.instance)).toBe(false);
    });

    it("prints all entries", () => {
        const parent = EmptyPredictionContext.instance;
        const context = new ArrayPredictionContext([parent, null], [1, PredictionContext.EMPTY_RETURN_STATE]);

        expect(context.toString()).toBe("[1, $, $]");
    });
});

describe("PredictionContext", () => {
    it("reserves a return state value for the end of a stack", () => {
        expect(PredictionContext.EMPTY_RETURN_STATE).toBe(0x7FFFFFFF);
    });
});

describe("PredictionContextCache", () => {
    it("returns the cached instance for an equal context", () => {
        const cache = new PredictionContextCache();
        const first = new SingletonPredictionContext(EmptyPredictionContext.instance, 3);
        const equal = new SingletonPredictionContext(EmptyPredictionContext.instance, 3);

        expect(cache.length).toBe(0);
        expect(cache.add(first)).toBe(first);
        expect(cache.add(equal)).toBe(first);
        expect(cache.get(equal)).toBe(first);
        expect(cache.length).toBe(1);
    });

    it("keeps distinct contexts apart", () => {
        const cache = new PredictionContextCache();
        const first = new SingletonPredictionContext(EmptyPredictionContext.instance, 3);
        const second = new SingletonPredictionContext(EmptyPredictionContext.instance, 4);

        cache.add(first);
        cache.add(second);

        expect(cache.length).toBe(2);
        expect(cache.get(first)).toBe(first);
        expect(cache.get(second)).toBe(second);
    });

    it("does not cache the empty context", () => {
        const cache = new PredictionContextCache();

        expect(cache.add(EmptyPredictionContext.instance)).toBe(EmptyPredictionContext.instance);
        expect(cache.length).toBe(0);
        expect(cache.get(EmptyPredictionContext.instance)).toBeUndefined();
    });
});
