/*
 * Copyright (c) The ANTLR Project. All rights reserved.
 * Use of this file is governed by the BSD 3-clause license that
 * can be found in the LICENSE.txt file in the project root.
 */

import { describe, expect, it } from "vitest";

import {
    Lexer, LexerActionExecutor, LexerActionType, LexerChannelAction, LexerCustomAction, LexerIndexedCustomAction,
    LexerModeAction, LexerMoreAction, LexerPopModeAction, LexerPushModeAction, LexerSkipAction, LexerTypeAction,
} from "../../src/index.js";

/** Records what the actions do, so their effect can be verified without a real lexer. */
class RecordingLexer {
    public type = 0;
    public channel = 0;
    public mode = 0;
    public readonly calls: string[] = [];

    public readonly inputStream = {
        index: 0,
        seek: (index: number) => {
            this.inputStream.index = index;
            this.calls.push(`seek ${index}`);
        },
    };

    public skip(): void {
        this.calls.push("skip");
        this.type = Lexer.SKIP;
    }

    public more(): void {
        this.calls.push("more");
    }

    public popMode(): number {
        this.calls.push("popMode");

        return this.mode;
    }

    public pushMode(mode: number): void {
        this.calls.push(`pushMode ${mode}`);
        this.mode = mode;
    }

    public action(_localctx: unknown, ruleIndex: number, actionIndex: number): void {
        this.calls.push(`action ${ruleIndex}:${actionIndex}`);
    }
};

const createLexer = (): { lexer: RecordingLexer; asLexer: Lexer; } => {
    const lexer = new RecordingLexer();

    return { lexer, asLexer: lexer as unknown as Lexer };
};

describe("Lexer actions", () => {
    it("declare their action type and position dependency", () => {
        const actions = [
            { action: new LexerChannelAction(2), type: LexerActionType.CHANNEL, positionDependent: false },
            { action: new LexerCustomAction(1, 2), type: LexerActionType.CUSTOM, positionDependent: true },
            { action: new LexerModeAction(3), type: LexerActionType.MODE, positionDependent: false },
            { action: LexerMoreAction.instance, type: LexerActionType.MORE, positionDependent: false },
            { action: LexerPopModeAction.instance, type: LexerActionType.POP_MODE, positionDependent: false },
            { action: new LexerPushModeAction(4), type: LexerActionType.PUSH_MODE, positionDependent: false },
            { action: LexerSkipAction.instance, type: LexerActionType.SKIP, positionDependent: false },
            { action: new LexerTypeAction(5), type: LexerActionType.TYPE, positionDependent: false },
        ];

        for (const entry of actions) {
            expect(entry.action.actionType).toBe(entry.type);
            expect(entry.action.isPositionDependent).toBe(entry.positionDependent);
        }
    });

    it("compares by their configuration", () => {
        expect(new LexerChannelAction(1).equals(new LexerChannelAction(1))).toBe(true);
        expect(new LexerChannelAction(1).equals(new LexerChannelAction(2))).toBe(false);
        expect(new LexerChannelAction(1).hashCode()).toBe(new LexerChannelAction(1).hashCode());

        expect(new LexerModeAction(1).equals(new LexerModeAction(2))).toBe(false);
        expect(new LexerPushModeAction(1).equals(new LexerPushModeAction(2))).toBe(false);
        expect(new LexerTypeAction(1).equals(new LexerTypeAction(2))).toBe(false);
        expect(new LexerCustomAction(1, 2).equals(new LexerCustomAction(1, 3))).toBe(false);
        expect(new LexerCustomAction(1, 2).equals(new LexerCustomAction(1, 2))).toBe(true);

        // The stateless actions only equal themselves.
        expect(LexerSkipAction.instance.equals(LexerSkipAction.instance)).toBe(true);
        expect(LexerMoreAction.instance.equals(LexerSkipAction.instance)).toBe(false);
    });

    it("changes the lexer state when executed", () => {
        const { lexer, asLexer } = createLexer();

        new LexerTypeAction(7).execute(asLexer);
        expect(lexer.type).toBe(7);

        new LexerChannelAction(3).execute(asLexer);
        expect(lexer.channel).toBe(3);

        new LexerModeAction(2).execute(asLexer);
        expect(lexer.mode).toBe(2);

        new LexerPushModeAction(4).execute(asLexer);
        expect(lexer.mode).toBe(4);

        LexerSkipAction.instance.execute(asLexer);
        expect(lexer.type).toBe(Lexer.SKIP);

        LexerMoreAction.instance.execute(asLexer);
        LexerPopModeAction.instance.execute(asLexer);
        new LexerCustomAction(1, 2).execute(asLexer);

        expect(lexer.calls).toEqual(["pushMode 4", "skip", "more", "popMode", "action 1:2"]);
    });

    it("only executes the wrapped action for an indexed action", () => {
        const { lexer, asLexer } = createLexer();

        new LexerIndexedCustomAction(5, new LexerTypeAction(9)).execute(asLexer);

        expect(lexer.type).toBe(9);
        expect(lexer.calls).toEqual([]);
    });
});

describe("LexerActionExecutor", () => {
    it("appends actions in order", () => {
        const executor = LexerActionExecutor.append(null, new LexerTypeAction(1));
        const appended = LexerActionExecutor.append(executor, new LexerChannelAction(2));

        expect(executor.lexerActions).toHaveLength(1);
        expect(appended.lexerActions).toHaveLength(2);
        expect(appended.lexerActions[0]).toBeInstanceOf(LexerTypeAction);
        expect(appended.lexerActions[1]).toBeInstanceOf(LexerChannelAction);
    });

    it("compares by its actions", () => {
        const a = new LexerActionExecutor([new LexerTypeAction(1), new LexerChannelAction(2)]);
        const b = new LexerActionExecutor([new LexerTypeAction(1), new LexerChannelAction(2)]);
        const c = new LexerActionExecutor([new LexerTypeAction(1), new LexerChannelAction(3)]);

        expect(a.equals(b)).toBe(true);
        expect(a.hashCode()).toBe(b.hashCode());
        expect(a.equals(c)).toBe(false);
    });

    it("fixes the offset for position dependent actions exactly once", () => {
        const positionDependent = new LexerActionExecutor([new LexerTypeAction(1), new LexerCustomAction(2, 3)]);
        const fixed = positionDependent.fixOffsetBeforeMatch(4);

        expect(fixed).not.toBe(positionDependent);
        expect(fixed.isPositionDependent).toBe(true);
        expect(fixed.lexerActions[0]).toBeInstanceOf(LexerTypeAction);
        expect(fixed.lexerActions[1]).toBeInstanceOf(LexerIndexedCustomAction);

        const indexed = fixed.lexerActions[1];
        if (!(indexed instanceof LexerIndexedCustomAction)) {
            throw new Error("Expected an indexed custom action.");
        }

        expect(indexed.offset).toBe(4);

        // Already fixed actions are kept as they are.
        expect(fixed.fixOffsetBeforeMatch(7)).toBe(fixed);
    });

    it("returns itself when there is nothing to fix", () => {
        const executor = new LexerActionExecutor([new LexerTypeAction(1)]);

        expect(executor.isPositionDependent).toBe(false);
        expect(executor.fixOffsetBeforeMatch(4)).toBe(executor);
    });

    it("seeks to the recorded offset and restores the input position", () => {
        const { lexer, asLexer } = createLexer();
        lexer.inputStream.index = 10;

        const executor = new LexerActionExecutor([new LexerIndexedCustomAction(3, new LexerTypeAction(8))]);
        executor.execute(asLexer, lexer.inputStream as never, 5);

        expect(lexer.type).toBe(8);
        expect(lexer.calls).toEqual(["seek 8", "seek 10"]);
    });

    it("does not seek when the offset already points to the current position", () => {
        const { lexer, asLexer } = createLexer();
        lexer.inputStream.index = 8;

        const executor = new LexerActionExecutor([new LexerIndexedCustomAction(3, new LexerTypeAction(8))]);
        executor.execute(asLexer, lexer.inputStream as never, 5);

        expect(lexer.calls).toEqual(["seek 8"]);
    });

    it("does nothing without an input stream", () => {
        const { lexer, asLexer } = createLexer();
        const executor = new LexerActionExecutor([new LexerTypeAction(8)]);

        executor.execute(asLexer);

        expect(lexer.type).toBe(0);
        expect(lexer.calls).toEqual([]);
    });
});
