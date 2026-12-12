/*
 * Copyright (c) The ANTLR Project. All rights reserved.
 * Use of this file is governed by the BSD 3-clause license that
 * can be found in the LICENSE.txt file in the project root.
 */

import { describe, expect, it } from "vitest";

import { DoubleDict, MultiMap } from "../../src/index.js";describe("MultiMap", () => {
    it("collects values per key", () => {
        const map = new MultiMap<string, number>();
        map.map("a", 1);
        map.map("a", 2);
        map.map("b", 3);

        expect(map.get("a")).toEqual([1, 2]);
        expect(map.get("b")).toEqual([3]);
        expect(map.get("c")).toBeUndefined();
    });

    it("flattens all entries into pairs", () => {
        const map = new MultiMap<string, number>();
        map.map("a", 1);
        map.map("a", 2);
        map.map("b", 3);

        expect(map.getPairs()).toEqual([["a", 1], ["a", 2], ["b", 3]]);
    });

    it("prints its entries", () => {
        const map = new MultiMap<string, number>();
        map.map("a", 1);
        map.map("a", 2);

        expect(map.toString()).toBe("{a=[1, 2]}");
        expect(new MultiMap<string, number>().toString()).toBe("{}");
    });
});

/** `DoubleDict` requires keys with content based equality, like every other hash based collection here. */
class NumberKey {
    public constructor(private readonly value: number) { }

    public hashCode(): number {
        return this.value;
    }

    public equals(other: unknown): boolean {
        return other instanceof NumberKey && other.value === this.value;
    }
}

describe("DoubleDict", () => {
    it("stores values for a pair of keys", () => {
        const dict = new DoubleDict<NumberKey, NumberKey, string>();

        expect(dict.get(new NumberKey(1), new NumberKey(2))).toBeNull();
        dict.set(new NumberKey(1), new NumberKey(2), "a");
        expect(dict.get(new NumberKey(1), new NumberKey(2))).toBe("a");
        expect(dict.get(new NumberKey(1), new NumberKey(3))).toBeNull();
        expect(dict.get(new NumberKey(2), new NumberKey(2))).toBeNull();
    });

    it("keeps the entries per first key apart", () => {
        const dict = new DoubleDict<NumberKey, NumberKey, string>();
        dict.set(new NumberKey(1), new NumberKey(1), "a");
        dict.set(new NumberKey(2), new NumberKey(1), "b");

        expect(dict.get(new NumberKey(1), new NumberKey(1))).toBe("a");
        expect(dict.get(new NumberKey(2), new NumberKey(1))).toBe("b");
    });

    it("overwrites an existing entry", () => {
        const dict = new DoubleDict<NumberKey, NumberKey, string>();
        dict.set(new NumberKey(1), new NumberKey(2), "a");
        dict.set(new NumberKey(1), new NumberKey(2), "b");

        expect(dict.get(new NumberKey(1), new NumberKey(2))).toBe("b");
    });
});
