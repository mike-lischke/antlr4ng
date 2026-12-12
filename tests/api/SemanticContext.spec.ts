/*
 * Copyright (c) The ANTLR Project. All rights reserved.
 * Use of this file is governed by the BSD 3-clause license that
 * can be found in the LICENSE.txt file in the project root.
 */

import { describe, expect, it } from "vitest";

import { SemanticContext } from "../../src/index.js";

const none = SemanticContext.NONE;

describe("SemanticContext", () => {
    it("short circuits AND contexts", () => {
        const predicate = new SemanticContext.Predicate(1, 2, false);

        // ANDing with null and with NONE leaves the other operand alone.
        expect(SemanticContext.andContext(null, predicate)).toBe(predicate);
        expect(SemanticContext.andContext(predicate, null)).toBe(predicate);
        expect(SemanticContext.andContext(none, predicate)).toBe(predicate);
        expect(SemanticContext.andContext(predicate, none)).toBe(predicate);
        expect(SemanticContext.andContext(null, null)).toBeNull();
    });

    it("combines two real predicates into an AND", () => {
        const a = new SemanticContext.Predicate(1, 2, false);
        const b = new SemanticContext.Predicate(3, 4, false);

        const combined = SemanticContext.andContext(a, b);
        expect(combined).not.toBeNull();
        expect(combined).not.toBe(a);
        expect(combined).not.toBe(b);
        expect(combined!.equals(SemanticContext.andContext(a, b)!)).toBe(true);
        expect(combined!.hashCode()).toBe(SemanticContext.andContext(a, b)!.hashCode());
    });

    it("short circuits OR contexts", () => {
        const predicate = new SemanticContext.Predicate(1, 2, false);

        expect(SemanticContext.orContext(null, predicate)).toBe(predicate);
        expect(SemanticContext.orContext(predicate, null)).toBe(predicate);
        expect(SemanticContext.orContext(null, null)).toBeNull();

        // NONE absorbs everything in an OR.
        expect(SemanticContext.orContext(none, predicate)).toBe(none);
        expect(SemanticContext.orContext(predicate, none)).toBe(none);
    });

    it("keeps only the lowest precedence of an AND", () => {
        const high = new SemanticContext.PrecedencePredicate(5);
        const low = new SemanticContext.PrecedencePredicate(2);
        const combined = SemanticContext.andContext(high, low)!;

        // The AND is reduced to the single precedence predicate with the lowest precedence.
        expect(combined).toBeInstanceOf(SemanticContext.PrecedencePredicate);
        if (!(combined instanceof SemanticContext.PrecedencePredicate)) {
            throw new Error("Expected a precedence predicate.");
        }

        expect(combined.precedence).toBe(2);
    });

    it("describes predicate contexts", () => {
        const predicate = new SemanticContext.Predicate(1, 2, false);
        const same = new SemanticContext.Predicate(1, 2, false);
        const contextDependent = new SemanticContext.Predicate(1, 2, true);
        const other = new SemanticContext.Predicate(1, 3, false);

        expect(predicate.ruleIndex).toBe(1);
        expect(predicate.predIndex).toBe(2);
        expect(predicate.isCtxDependent).toBe(false);
        expect(predicate.equals(predicate)).toBe(true);
        expect(predicate.equals(same)).toBe(true);

        // Context dependency is part of the identity, like in the Java runtime.
        expect(predicate.equals(contextDependent)).toBe(false);
        expect(predicate.equals(other)).toBe(false);
        expect(predicate.hashCode()).toBe(same.hashCode());
        expect(predicate.toString()).toBe("{1:2}?");
    });

    it("orders precedence predicates", () => {
        const three = new SemanticContext.PrecedencePredicate(3);
        const four = new SemanticContext.PrecedencePredicate(4);

        expect(three.compareTo(new SemanticContext.PrecedencePredicate(5))).toBeLessThan(0);
        expect(new SemanticContext.PrecedencePredicate(5).compareTo(three)).toBeGreaterThan(0);
        expect(three.compareTo(new SemanticContext.PrecedencePredicate(3))).toBe(0);

        expect(three.equals(new SemanticContext.PrecedencePredicate(3))).toBe(true);
        expect(three.equals(four)).toBe(false);
        expect(three.toString()).toBe("{3>=prec}?");
    });

    it("uses a predicate that is always true as the default context", () => {
        expect(none).toBeInstanceOf(SemanticContext.Predicate);
        expect(none.ruleIndex).toBe(-1);
        expect(none.predIndex).toBe(-1);
        expect(none.isCtxDependent).toBe(false);
    });
});
