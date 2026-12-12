/*
 * Copyright (c) The ANTLR Project. All rights reserved.
 * Use of this file is governed by the BSD 3-clause license that
 * can be found in the LICENSE.txt file in the project root.
 */

import { describe, expect, it } from "vitest";

import {
    AbstractParseTreeVisitor, CommonToken, ErrorNode, InterpreterRuleContext, ParseTree, ParseTreeListener,
    ParseTreeWalker, ParserRuleContext, TerminalNode, Token, Trees,
} from "../../src/index.js";

/**
 * Builds the tree `start(child(a) b)`.
 *
 * @returns The root context and the leaf nodes.
 */
const createTree = (): { root: ParserRuleContext; child: ParserRuleContext; a: TerminalNode;
    b: ErrorNode; } => {
    const startToken = CommonToken.fromType(1, "a");
    startToken.setTokenIndex(0);
    const stopToken = CommonToken.fromType(2, "b");
    stopToken.setTokenIndex(1);

    const root = new TestContext(null, -1, 0);
    root.start = startToken;
    root.stop = stopToken;

    const child = new TestContext(root, 1, 1);
    root.addChild(child);

    const a = new TerminalNode(startToken);
    child.children.push(a);

    const b = new ErrorNode(stopToken);
    root.children.push(b);

    return { root, child, a, b };
};

/** A rule context with a rule index, which the generated contexts provide through their overrides. */
class TestContext extends ParserRuleContext {
    public constructor(parent: ParserRuleContext | null, invokingState: number, private readonly index: number) {
        super(parent, invokingState);
    }

    public override get ruleIndex(): number {
        return this.index;
    }
}

describe("Trees", () => {
    it("prints a tree with rule names", () => {
        const { root } = createTree();

        expect(Trees.toStringTree(root, ["start", "child"])).toBe("(start (child a) b)");
    });

    it("prints a tree without rule names", () => {
        const { root } = createTree();

        expect(Trees.toStringTree(root, null)).toBe("([] ([1] a) b)");
    });

    it("returns the text of a node", () => {
        const { root, child, a } = createTree();

        expect(Trees.getNodeText(child, ["start", "child"])).toBe("child");
        expect(Trees.getNodeText(a, ["start", "child"])).toBe("a");
        expect(Trees.getNodeText(root, null)).toBe("[]");
    });

    it("collects children and descendants", () => {
        const { root, child, a, b } = createTree();

        expect(Trees.getChildren(root)).toEqual([child, b]);
        expect(Trees.getChildren(a)).toEqual([]);

        // Descendants include the node itself.
        expect(Trees.descendants(root)).toEqual([root, child, a, b]);
        expect(Trees.descendants(a)).toEqual([a]);
    });

    it("collects ancestors", () => {
        const { root, child } = createTree();

        expect(Trees.getAncestors(child)).toEqual([root]);
        expect(Trees.getAncestors(root)).toEqual([]);
    });

    it("knows about ancestor relationships", () => {
        const { root, child } = createTree();
        const grandchild = new TestContext(child, 2, 2);
        child.addChild(grandchild);

        expect(Trees.isAncestorOf(child, grandchild)).toBe(true);
        expect(Trees.isAncestorOf(grandchild, child)).toBe(false);
        expect(Trees.isAncestorOf(null, root)).toBe(false);
        expect(Trees.isAncestorOf(child, null)).toBe(false);

        // A node without a parent can never be reported as an ancestor, not even the root (same as in Java).
        expect(Trees.isAncestorOf(root, grandchild)).toBe(false);
    });

    it("finds nodes by token type and rule index", () => {
        const { root, child, a, b } = createTree();

        expect(Trees.findAllTokenNodes(root, 1)).toEqual([a]);
        expect(Trees.findAllTokenNodes(root, 2)).toEqual([b]);
        expect(Trees.findAllTokenNodes(root, 3)).toEqual([]);
        expect(Trees.findAllRuleNodes(root, 1)).toEqual([child]);
        expect(Trees.findAllRuleNodes(root, 0)).toEqual([root]);
    });
});

describe("ParseTreeWalker", () => {
    it("walks the tree in depth first order", () => {
        const { root, child, a, b } = createTree();
        const events: string[] = [];

        const listener: ParseTreeListener = {
            visitTerminal: (node) => {
                events.push("terminal " + node.getText());
            },
            visitErrorNode: (node) => {
                events.push("error " + node.getText());
            },
            enterEveryRule: (ctx) => {
                events.push("enter " + ctx.ruleIndex);
            },
            exitEveryRule: (ctx) => {
                events.push("exit " + ctx.ruleIndex);
            },
        };

        ParseTreeWalker.DEFAULT.walk(listener, root);

        expect(events).toEqual([
            "enter 0",
            "enter 1",
            "terminal a",
            "exit 1",
            "error b",
            "exit 0",
        ]);

        // The visited nodes are the ones created above.
        expect(child.getChildCount()).toBe(1);
        expect(a.getSymbol().type).toBe(1);
        expect(b.getSymbol().type).toBe(2);
    });

    it("starts walking at a subtree", () => {
        const { child } = createTree();
        const events: string[] = [];

        ParseTreeWalker.DEFAULT.walk({
            visitTerminal: (node) => {
                events.push(node.getText());
            },
            visitErrorNode: () => {
                // Not relevant for this test.
            },
            enterEveryRule: () => {
                // Not relevant for this test.
            },
            exitEveryRule: () => {
                // Not relevant for this test.
            },
        }, child);

        expect(events).toEqual(["a"]);
    });
});

describe("Parse tree visitor", () => {
    it("visits all children by default", () => {
        class CountingVisitor extends AbstractParseTreeVisitor<number> {
            public override visitTerminal(_node: TerminalNode): number {
                return 1;
            }

            public override visitErrorNode(_node: ErrorNode): number {
                return 1;
            }

            protected override defaultResult(): number {
                return 0;
            }

            protected override aggregateResult(aggregate: number, nextResult: number): number {
                return aggregate + nextResult;
            }
        }

        const { root } = createTree();
        expect(new CountingVisitor().visit(root)).toBe(2);
        expect(new CountingVisitor().visitTerminal(new TerminalNode(CommonToken.fromType(1, "x")))).toBe(1);
    });

    it("can stop visiting early", () => {
        class FirstOnlyVisitor extends AbstractParseTreeVisitor<number> {
            public override visitTerminal(node: TerminalNode): number {
                return node.getSymbol().type;
            }

            protected override defaultResult(): number {
                return 0;
            }

            protected override aggregateResult(aggregate: number, nextResult: number): number {
                return aggregate + nextResult;
            }

            protected override shouldVisitNextChild(_node: ParseTree, currentResult: number): boolean {
                return currentResult === 0;
            }
        }

        const { root } = createTree();

        // Visiting stops as soon as the first terminal contributed to the result.
        expect(new FirstOnlyVisitor().visit(root)).toBe(1);
    });

    it("returns null for empty nodes", () => {
        class EmptyVisitor extends AbstractParseTreeVisitor<number> {
            protected override defaultResult(): number | null {
                return null;
            }
        }

        const context = new ParserRuleContext(null, -1);

        expect(new EmptyVisitor().visit(context)).toBeNull();
        expect(new EmptyVisitor().visitTerminal(new TerminalNode(CommonToken.fromType(Token.EOF)))).toBeNull();
    });
});

describe("TerminalNode", () => {
    it("exposes its symbol and text", () => {
        const token = CommonToken.fromType(4, "hello");
        token.setTokenIndex(3);
        const node = new TerminalNode(token);

        expect(node.getSymbol()).toBe(token);
        expect(node.getPayload()).toBe(token);
        expect(node.getText()).toBe("hello");
        expect(node.getSourceInterval().start).toBe(3);
        expect(node.getChildCount()).toBe(0);
        expect(node.getChild(0)).toBeNull();
        expect(node.toStringTree()).toBe("hello");
    });
});

describe("InterpreterRuleContext", () => {
    it("reports the rule index it was created with", () => {
        const parent = new ParserRuleContext(null, -1);
        const context = new InterpreterRuleContext(7, parent, 3);

        expect(context.ruleIndex).toBe(7);
        expect(context.parent).toBe(parent);
        expect(context.invokingState).toBe(3);
    });

    it("works without a parent and invoking state", () => {
        const context = new InterpreterRuleContext(2, null);

        expect(context.ruleIndex).toBe(2);
        expect(context.parent).toBeNull();
    });
});
