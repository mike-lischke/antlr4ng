/*
 * Copyright (c) The ANTLR Project. All rights reserved.
 * Use of this file is governed by the BSD 3-clause license that
 * can be found in the LICENSE.txt file in the project root.
 */

import { describe, expect, it } from "vitest";

import {
    CharStream, CommonToken, ParserRuleContext, TerminalNode, XPathLexer, XPathLexerErrorListener,
    XPathRuleAnywhereElement, XPathRuleElement, XPathTokenAnywhereElement, XPathTokenElement,
    XPathWildcardAnywhereElement, XPathWildcardElement,
} from "../../src/index.js";

/** A rule context with a rule index, as generated contexts provide it. */
class TestContext extends ParserRuleContext {
    public constructor(parent: ParserRuleContext | null, invokingState: number, private readonly index: number) {
        super(parent, invokingState);
    }

    public override get ruleIndex(): number {
        return this.index;
    }
}

/**
 * Builds `root(rule(x) terminal(y))` where the token types are 1 and 2.
 *
 * @returns The root and the interesting child nodes.
 */
const createTree = (): { root: TestContext; rule: TestContext; terminal: TerminalNode; } => {
    const root = new TestContext(null, -1, 0);

    const rule = new TestContext(root, 1, 1);
    root.addChild(rule);

    const x = new TerminalNode(CommonToken.fromType(1, "x"));
    const y = new TerminalNode(CommonToken.fromType(2, "y"));
    rule.children.push(x, y);

    return { root, rule, terminal: y };
};

describe("XPath elements", () => {
    it("keeps the node name and prints it", () => {
        const element = new XPathRuleElement("name", 1);

        expect(element.invert).toBe(false);
        expect(element.toString()).toBe("XPathRuleElement[name]");

        element.invert = true;
        expect(element.toString()).toBe("XPathRuleElement[!name]");
    });

    it("selects child rules by index", () => {
        const { root } = createTree();
        const element = new XPathRuleElement("rule", 1);

        expect(element.evaluate(root)).toHaveLength(1);
        expect(new XPathRuleElement("other", 2).evaluate(root)).toHaveLength(0);
        expect(element.toString()).toBe("XPathRuleElement[rule]");
    });

    it("selects child terminals by token type", () => {
        const { rule } = createTree();

        expect(new XPathTokenElement("A", 1).evaluate(rule)).toHaveLength(1);
        expect(new XPathTokenElement("B", 3).evaluate(rule)).toHaveLength(0);
        expect(new XPathTokenElement("A", 1).toString()).toBe("XPathTokenElement[A]");
    });

    it("selects all children with a wildcard", () => {
        const { rule } = createTree();

        expect(new XPathWildcardElement().evaluate(rule)).toHaveLength(2);
        expect(new XPathWildcardElement().toString()).toBe("XPathWildcardElement[*]");
    });

    it("searches rules anywhere in the tree", () => {
        const { root, rule } = createTree();
        const element = new XPathRuleAnywhereElement("rule", 1);

        expect(element.evaluate(root)).toEqual([rule]);
        expect(element.toString()).toBe("XPathRuleAnywhereElement[rule]");
    });

    it("searches terminals anywhere in the tree", () => {
        const { root, terminal } = createTree();
        const element = new XPathTokenAnywhereElement("B", 2);

        expect(element.evaluate(root)).toEqual([terminal]);
        expect(element.toString()).toBe("XPathTokenAnywhereElement[B]");
    });

    it("collects all descendants with a wildcard anywhere", () => {
        const { root } = createTree();
        const nodes = new XPathWildcardAnywhereElement().evaluate(root);

        // Descendants include the node itself.
        expect(nodes[0]).toBe(root);
        expect(nodes.length).toBeGreaterThan(1);
        expect(new XPathWildcardAnywhereElement().toString()).toBe("XPathWildcardAnywhereElement[*]");
    });
});

describe("XPathLexerErrorListener", () => {
    it("ignores syntax errors", () => {
        const listener = new XPathLexerErrorListener();
        const lexer = new XPathLexer(CharStream.fromString("//rule"));

        expect(() => {
            listener.syntaxError(lexer, null, 1, 2, "message", null);
        }).not.toThrow();
    });
});
