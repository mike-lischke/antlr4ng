/*
 * Copyright (c) The ANTLR Project. All rights reserved.
 * Use of this file is governed by the BSD 3-clause license that
 * can be found in the LICENSE.txt file in the project root.
 */

import { DecisionState } from "./DecisionState.js";
import { ATNConfig } from "./ATNConfig.js";
import { LexerActionExecutor } from "./LexerActionExecutor.js";
import { ATNState } from "./ATNState.js";
import { PredictionContext } from "./PredictionContext.js";
import { MurmurHash } from "../utils/MurmurHash.js";
import { SemanticContext } from "./index.js";

export class LexerATNConfig extends ATNConfig {
    /**
     * This is the backing field for {@link #getLexerActionExecutor}.
     */
    public readonly lexerActionExecutor: LexerActionExecutor | null;

    public readonly passedThroughNonGreedyDecision: boolean;

    private constructor(state: ATNState, alt: number, context: PredictionContext | null,
        semanticContext: SemanticContext | null, lexerActionExecutor: LexerActionExecutor | null,
        passedThroughNonGreedyDecision: boolean, reachesIntoOuterContext = false,
        precedenceFilterSuppressed = false) {
        super(state, alt, context, semanticContext, reachesIntoOuterContext, precedenceFilterSuppressed);

        this.lexerActionExecutor = lexerActionExecutor;
        this.passedThroughNonGreedyDecision = passedThroughNonGreedyDecision;
    }

    public static createWithExecutor(config: LexerATNConfig, state: ATNState,
        lexerActionExecutor: LexerActionExecutor | null): LexerATNConfig {
        return new LexerATNConfig(state, config.alt, config.context, config.semanticContext, lexerActionExecutor,
            LexerATNConfig.checkNonGreedyDecision(config, state), config.reachesIntoOuterContext,
            config.precedenceFilterSuppressed);
    }

    public static override createWithConfig(state: ATNState, config: LexerATNConfig,
        context?: PredictionContext | null): LexerATNConfig {

        return new LexerATNConfig(state, config.alt, context === undefined ? config.context : context,
            config.semanticContext, config.lexerActionExecutor, LexerATNConfig.checkNonGreedyDecision(config, state),
            config.reachesIntoOuterContext, config.precedenceFilterSuppressed);
    }

    public static override createWithContext(state: ATNState, alt: number, context: PredictionContext): LexerATNConfig {
        // A fresh configuration, like the `LexerATNConfig(state, alt, context)` constructor in Java: no action
        // executor, no semantic context and no non-greedy decision yet.
        return new LexerATNConfig(state, alt, context, null, null, false);
    }

    private static checkNonGreedyDecision(source: LexerATNConfig, target: ATNState): boolean {
        if (source.passedThroughNonGreedyDecision) {
            return true;
        }

        return target instanceof DecisionState && target.nonGreedy;
    }

    public override hashCode(): number {
        if (this.cachedHashCode === undefined) {
            let hashCode = MurmurHash.initialize(7);
            hashCode = MurmurHash.update(hashCode, this.state.stateNumber);
            hashCode = MurmurHash.update(hashCode, this.alt);
            hashCode = MurmurHash.updateFromComparable(hashCode, this.context);
            hashCode = MurmurHash.updateFromComparable(hashCode, this.semanticContext);
            hashCode = MurmurHash.update(hashCode, this.passedThroughNonGreedyDecision ? 1 : 0);
            hashCode = MurmurHash.updateFromComparable(hashCode, this.lexerActionExecutor);
            hashCode = MurmurHash.finish(hashCode, 6);
            this.cachedHashCode = hashCode;
        }

        return this.cachedHashCode;
    }

    public override equals(other: LexerATNConfig): boolean {
        if (this === other) {
            return true;
        }

        return this.passedThroughNonGreedyDecision === other.passedThroughNonGreedyDecision &&
            (this.lexerActionExecutor && other.lexerActionExecutor
                ? this.lexerActionExecutor.equals(other.lexerActionExecutor)
                : !other.lexerActionExecutor
            ) && super.equals(other);

    }

}
