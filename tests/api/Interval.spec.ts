/*
 * Copyright (c) The ANTLR Project. All rights reserved.
 * Use of this file is governed by the BSD 3-clause license that
 * can be found in the LICENSE.txt file in the project root.
 */

import { describe, expect, it } from "vitest";

import { Interval } from "../../src/index.js";

describe("Interval", () => {
    it("shares instances for single character intervals in the pool range", () => {
        expect(Interval.of(5, 5)).toBe(Interval.of(5, 5));
        expect(Interval.of(Interval.INTERVAL_POOL_MAX_VALUE, Interval.INTERVAL_POOL_MAX_VALUE))
            .toBe(Interval.of(Interval.INTERVAL_POOL_MAX_VALUE, Interval.INTERVAL_POOL_MAX_VALUE));
    });

    it("creates new instances outside the pool range", () => {
        expect(Interval.of(0, 1)).not.toBe(Interval.of(0, 1));
        expect(Interval.of(-1, -1)).not.toBe(Interval.of(-1, -1));
        expect(Interval.of(Interval.INTERVAL_POOL_MAX_VALUE + 1, Interval.INTERVAL_POOL_MAX_VALUE + 1))
            .not.toBe(Interval.of(Interval.INTERVAL_POOL_MAX_VALUE + 1, Interval.INTERVAL_POOL_MAX_VALUE + 1));
    });

    it("compares by start and stop", () => {
        const interval = Interval.of(0, 10);
        interval.hashCode(); // Prime the cached hash code, which must survive the comparison.
        interval.hashCode();

        expect(interval.equals(Interval.of(0, 10))).toBe(true);
        expect(interval.equals(Interval.of(0, 11))).toBe(false);
        expect(interval.hashCode()).toBe(Interval.of(0, 10).hashCode());
        expect(interval.hashCode()).not.toBe(Interval.of(0, 11).hashCode());
    });

    it("reports its length, but 0 for invalid intervals", () => {
        expect(Interval.of(3, 7).length).toBe(5);
        expect(Interval.of(3, 3).length).toBe(1);
        expect(Interval.of(7, 3).length).toBe(0);
    });

    it("computes the relations to another interval", () => {
        const interval = Interval.of(10, 20);

        expect(interval.disjoint(Interval.of(21, 30))).toBe(true);
        expect(interval.disjoint(Interval.of(19, 30))).toBe(false);
        expect(interval.startsBeforeDisjoint(Interval.of(21, 30))).toBe(true);
        expect(interval.startsBeforeDisjoint(Interval.of(19, 30))).toBe(false);
        expect(interval.startsAfterDisjoint(Interval.of(1, 5))).toBe(true);
        expect(interval.startsAfterDisjoint(Interval.of(1, 15))).toBe(false);

        expect(interval.adjacent(Interval.of(21, 25))).toBe(true);
        expect(interval.adjacent(Interval.of(5, 9))).toBe(true);
        expect(interval.adjacent(Interval.of(22, 25))).toBe(false);

        expect(interval.properlyContains(Interval.of(12, 18))).toBe(true);
        expect(interval.properlyContains(Interval.of(10, 20))).toBe(true);
        expect(interval.properlyContains(Interval.of(9, 18))).toBe(false);
    });

    it("combines intervals", () => {
        expect(Interval.of(10, 20).union(Interval.of(15, 30))).toEqual(Interval.of(10, 30));
        expect(Interval.of(10, 20).intersection(Interval.of(15, 30))).toEqual(Interval.of(15, 20));
        expect(Interval.of(10, 20).intersection(Interval.of(30, 40))).toEqual(Interval.of(30, 20));
    });

    it("subtracts an interval that is not properly contained", () => {
        const interval = Interval.of(10, 20);

        expect(interval.differenceNotProperlyContained(Interval.of(0, 12))).toEqual(Interval.of(13, 20));
        expect(interval.differenceNotProperlyContained(Interval.of(18, 30))).toEqual(Interval.of(10, 17));

        // Callers must not pass a properly contained interval: the method cannot express the two resulting ranges and
        // only returns the left remainder (same as the Java implementation).
        expect(interval.differenceNotProperlyContained(Interval.of(12, 18))).toEqual(Interval.of(10, 11));
        expect(interval.differenceNotProperlyContained(Interval.of(30, 40))).toBeNull();
    });

    it("prints its bounds", () => {
        expect(Interval.of(1, 2).toString()).toBe("1..2");
        expect(Interval.INVALID_INTERVAL.toString()).toBe("-1..-2");
    });
});
