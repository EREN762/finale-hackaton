"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RlRetrainService = void 0;
class RlRetrainService {
    constructor(timeoutMs = 120000) {
        this.timeoutMs = timeoutMs;
    }
    resolveEndpoint() {
        const explicit = process.env.ML_RETRAIN_URL?.trim();
        if (explicit)
            return explicit;
        const base = process.env.ML_SERVICE_URL?.trim();
        if (!base) {
            throw new Error("ML_RETRAIN_URL ou ML_SERVICE_URL requis pour le re-entrainement");
        }
        return `${base.replace(/\/$/, "")}/retrain`;
    }
    async trigger(params) {
        const endpoint = this.resolveEndpoint();
        const startedAt = new Date().toISOString();
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), this.timeoutMs);
        try {
            const response = await fetch(endpoint, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    initiatedBy: params.initiatedBy ?? "frontend",
                    source: params.source ?? "ui_button",
                    startedAt,
                }),
                signal: controller.signal,
            });
            const asText = await response.text();
            let upstream = asText;
            try {
                upstream = asText ? JSON.parse(asText) : null;
            }
            catch {
                // texte brut conservé
            }
            if (!response.ok) {
                throw new Error(`Re-entrainement distant a échoué (${response.status})`);
            }
            return {
                ok: true,
                mode: "remote",
                endpoint,
                startedAt,
                upstream,
            };
        }
        finally {
            clearTimeout(timer);
        }
    }
}
exports.RlRetrainService = RlRetrainService;
