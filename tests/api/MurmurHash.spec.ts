/*
 * Copyright (c) The ANTLR Project. All rights reserved.
 * Use of this file is governed by the BSD 3-clause license that
 * can be found in the LICENSE.txt file in the project root.
 */

import { describe, expect, it } from "vitest";

import { MurmurHash } from "../../src/index.js";

describe("MurmurHash", () => {
    it("uses a fixed seed by default", () => {
        expect(MurmurHash.initialize()).toBe(701);
        expect(MurmurHash.initialize(5)).toBe(5);
    });

    it("mixes every value into the intermediate hash", () => {
        const start = MurmurHash.initialize();
        const one = MurmurHash.update(start, 1);
        const two = MurmurHash.update(start, 2);

        expect(one).not.toBe(start);
        expect(one).not.toBe(two);
    });

    it("depends on the entry count when finishing", () => {
        const hash = MurmurHash.update(MurmurHash.initialize(), 42);

        expect(MurmurHash.finish(hash, 1)).not.toBe(MurmurHash.finish(hash, 2));
    });

    it("hashes comparable values through their own hash code", () => {
        const hash = MurmurHash.initialize();

        expect(MurmurHash.updateFromComparable(hash, {
            hashCode: () => {
                return 17;
            },
            equals: () => {
                return false;
            },
        })).toBe(MurmurHash.update(hash, 17));

        // Absent values count as 0, they must not shift the hash.
        expect(MurmurHash.updateFromComparable(hash)).toBe(MurmurHash.update(hash, 0));
        expect(MurmurHash.updateFromComparable(hash, null)).toBe(MurmurHash.update(hash, 0));
    });

    it("implements the single value convenience on top of update and finish", () => {
        expect(MurmurHash.hashCode(11, 3))
            .toBe(MurmurHash.finish(MurmurHash.update(MurmurHash.initialize(3), 11), 1));
    });

    it("produces stable hashes", () => {
        // Recorded from the current implementation: these values are part of the ATN prediction cache keys, so a
        // change here silently invalidates every DFA state.
        expect(MurmurHash.hashCode(0)).toBe(-2059725032);
        expect(MurmurHash.hashCode(1)).toBe(1198788851);
        expect(MurmurHash.hashCode(0x10FFFF)).toBe(415373477);
    });
});
