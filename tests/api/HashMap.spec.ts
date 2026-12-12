/*
 * Copyright (c) The ANTLR Project. All rights reserved.
 * Use of this file is governed by the BSD 3-clause license that
 * can be found in the LICENSE.txt file in the project root.
 */

import { describe, expect, it } from "vitest";

import { type EqualityComparator, HashMap, OrderedHashMap } from "../../src/index.js";

/** The key type of all collection tests: maps and sets require objects with content based equality. */
class TestKey {
    public constructor(public readonly value: number, private readonly hashCodeOverride?: number) { }

    public hashCode(): number {
        return this.hashCodeOverride ?? this.value;
    }

    public equals(other: unknown): boolean {
        return other instanceof TestKey && other.value === this.value;
    }
}

describe("HashMap", () => {
    it("stores and retrieves values", () => {
        const map = new HashMap<TestKey, string>();

        expect(map.isEmpty).toBe(true);
        expect(map.get(new TestKey(1))).toBeUndefined();
        expect(map.set(new TestKey(1), "one")).toBeUndefined();
        expect(map.get(new TestKey(1))).toBe("one");
        expect(map.get(new TestKey(2))).toBeUndefined();
        expect(map.size).toBe(1);
        expect(map.isEmpty).toBe(false);
    });

    it("returns the previous value when a key is overwritten", () => {
        const map = new HashMap<TestKey, string>();
        map.set(new TestKey(1), "one");

        expect(map.set(new TestKey(1), "eins")).toBe("one");
        expect(map.get(new TestKey(1))).toBe("eins");
        expect(map.size).toBe(1);
    });

    it("only sets absent keys with setIfAbsent", () => {
        const map = new HashMap<TestKey, string>();

        expect(map.setIfAbsent(new TestKey(1), "one")).toBeUndefined();
        expect(map.setIfAbsent(new TestKey(1), "eins")).toBe("one");
        expect(map.get(new TestKey(1))).toBe("one");
    });

    it("reports the presence of keys", () => {
        const map = new HashMap<TestKey, string>();
        map.set(new TestKey(1), "one");

        expect(map.containsKey(new TestKey(1))).toBe(true);
        expect(map.containsKey(new TestKey(2))).toBe(false);
    });

    it("iterates keys and values", () => {
        const map = new HashMap<TestKey, number>();
        map.set(new TestKey(1), 10);
        map.set(new TestKey(2), 20);

        expect([...map.keys()].map((key) => {
            return key.value;
        }).sort()).toEqual([1, 2]);

        expect([...map.values()].sort()).toEqual([10, 20]);
    });

    it("clears all entries", () => {
        const map = new HashMap<TestKey, string>();
        map.set(new TestKey(1), "one");
        map.clear();

        expect(map.isEmpty).toBe(true);
        expect(map.size).toBe(0);
        expect(map.get(new TestKey(1))).toBeUndefined();
    });

    it("compares entries by value", () => {
        const a = new HashMap<TestKey, string>();
        a.set(new TestKey(1), "one");
        a.set(new TestKey(2), "two");

        const b = new HashMap<TestKey, string>();
        b.set(new TestKey(2), "two");
        b.set(new TestKey(1), "one");

        expect(a.equals(b)).toBe(true);
        expect(a.hashCode()).toBe(b.hashCode());

        b.set(new TestKey(1), "eins");
        expect(a.equals(b)).toBe(false);
    });

    it("copies another map", () => {
        const source = new HashMap<TestKey, string>();
        source.set(new TestKey(1), "one");

        const copy = new HashMap<TestKey, string>(source);
        expect(copy.get(new TestKey(1))).toBe("one");

        // The copy is independent of the original.
        copy.set(new TestKey(2), "two");
        expect(source.get(new TestKey(2))).toBeUndefined();
    });

    it("handles keys that collide in the same bucket", () => {
        // Every key hashes to the same bucket, so the entries have to be compared with the key comparator.
        const map = new HashMap<TestKey, string>();
        for (let i = 0; i < 100; i++) {
            map.set(new TestKey(i, 42), `${i}`);
        }

        expect(map.size).toBe(100);
        for (let i = 0; i < 100; i++) {
            expect(map.get(new TestKey(i, 42))).toBe(`${i}`);
        }
        expect(map.get(new TestKey(100, 42))).toBeUndefined();
    });

    it("uses a custom key comparator", () => {
        const comparator: EqualityComparator<TestKey> = {
            hashCode: (key) => {
                return Math.abs(key.value) % 10;
            },
            equals: (a, b) => {
                return Math.abs(a.value) === Math.abs(b.value);
            },
        };

        const map = new HashMap<TestKey, string>(comparator);
        map.set(new TestKey(-5), "minus five");

        // The comparator ignores the sign, so the positive key finds the value set with the negative one.
        expect(map.get(new TestKey(5))).toBe("minus five");
    });
});

describe("OrderedHashMap", () => {
    it("keeps the insertion order for keys and values", () => {
        const map = new OrderedHashMap<TestKey, string>();
        map.set(new TestKey(3), "three");
        map.set(new TestKey(1), "one");
        map.set(new TestKey(2), "two");

        expect([...map.keys()].map((key) => {
            return key.value;
        })).toEqual([3, 1, 2]);

        expect([...map.values()]).toEqual(["three", "one", "two"]);
    });

    it("does not duplicate the order entry when a value is overwritten", () => {
        const map = new OrderedHashMap<TestKey, string>();
        map.set(new TestKey(1), "one");
        map.set(new TestKey(2), "two");
        map.set(new TestKey(1), "eins");

        expect([...map.keys()].map((key) => {
            return key.value;
        })).toEqual([1, 2]);

        expect([...map.values()]).toEqual(["eins", "two"]);
    });

    it("tracks keys added by setIfAbsent", () => {
        const map = new OrderedHashMap<TestKey, string>();
        map.setIfAbsent(new TestKey(1), "one");
        map.setIfAbsent(new TestKey(1), "eins");

        expect([...map.keys()].map((key) => {
            return key.value;
        })).toEqual([1]);

        expect(map.get(new TestKey(1))).toBe("one");
    });

    it("resets the order when cleared", () => {
        const map = new OrderedHashMap<TestKey, string>();
        map.set(new TestKey(1), "one");
        map.clear();
        map.set(new TestKey(2), "two");

        expect([...map.keys()].map((key) => {
            return key.value;
        })).toEqual([2]);
    });

    it("only equals other ordered maps", () => {
        const ordered = new OrderedHashMap<TestKey, string>();
        ordered.set(new TestKey(1), "one");

        const unordered = new HashMap<TestKey, string>();
        unordered.set(new TestKey(1), "one");

        const otherOrdered = new OrderedHashMap<TestKey, string>();
        otherOrdered.set(new TestKey(1), "one");

        expect(ordered.equals(otherOrdered)).toBe(true);
        expect(ordered.equals(unordered)).toBe(false);
    });
});
