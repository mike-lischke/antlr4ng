/*
 * Copyright (c) 2012-2017 The ANTLR Project. All rights reserved.
 * Use of this file is governed by the BSD 3-clause license that
 * can be found in the LICENSE.txt file in the project root.
 */

import { describe, expect, it } from "vitest";

import { ATNDeserializer, ATNSerializer, RuleStartState, RuleStopState } from "../../src/index.js";
import { MySQLLexer } from "../benchmarks/generated/MySQLLexer.js";
import { MySQLParser } from "../benchmarks/generated/MySQLParser.js";

describe("Test Serialization and Deserialization", () => {
    it("Lexer", () => {
         
        const serialized = MySQLLexer._serializedATN;

        const deserializer = new ATNDeserializer();
        const atn = deserializer.deserialize(serialized);

        const serializer = new ATNSerializer(atn);
        const serialized2 = serializer.serialize();

        expect(serialized2.length).toBe(serialized.length);

        expect(serialized2).toEqual(serialized);
    });

    it("Parser", () => {
         
        const serialized = MySQLParser._serializedATN;

        const deserializer = new ATNDeserializer();
        const atn = deserializer.deserialize(serialized);

        const serializer = new ATNSerializer(atn);
        const serialized2 = serializer.serialize();

        expect(serialized2.length).toBe(serialized.length);

        expect(serialized2).toEqual(serialized);
    });

    it("State lookup", () => {
        const atn = new ATNDeserializer().deserialize(MySQLParser._serializedATN);

        const state = atn.getState(0);
        expect(state).toBe(atn.states[0]);

        expect(() => {
            atn.getState(atn.states.length);
        }).toThrow(/^Invalid ATN state number/);

        const ruleStartState = atn.getRuleStartState(0);
        expect(ruleStartState).toBeInstanceOf(RuleStartState);

        const ruleStopState = atn.getRuleStopState(0);
        expect(ruleStopState).toBeInstanceOf(RuleStopState);
        expect(ruleStopState).toBe(ruleStartState.stopState);

        // Removed states keep their slot, so a lookup has to fail instead of returning a stale state.
        atn.removeState(state);
        expect(() => {
            atn.getState(0);
        }).toThrow(/^Invalid ATN state number 0/);
    });
});
