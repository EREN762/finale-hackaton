"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AiModelWithFallback = void 0;
class AiModelWithFallback {
    constructor(primary, fallback) {
        this.primary = primary;
        this.fallback = fallback;
    }
    async analyze(transaction) {
        try {
            return await this.primary.analyze(transaction);
        }
        catch (err) {
            const enabled = process.env.ML_FALLBACK_SIMULATED === "true";
            if (!enabled)
                throw err;
            console.warn("[AiModelWithFallback] ML indisponible, simulateur", err);
            return this.fallback.analyze(transaction);
        }
    }
}
exports.AiModelWithFallback = AiModelWithFallback;
