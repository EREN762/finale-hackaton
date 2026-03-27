"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.HttpMlModelService = void 0;
const mlPayloadMapper_1 = require("./mlPayloadMapper");
function extractFirstResult(modelJson) {
    if (!modelJson || typeof modelJson !== "object") {
        throw new Error("Réponse ML invalide");
    }
    const root = modelJson;
    const r = root.result;
    if (r == null) {
        throw new Error("Réponse ML sans champ result");
    }
    if (Array.isArray(r)) {
        if (r.length === 0)
            throw new Error("Réponse ML: result vide");
        return r[0];
    }
    return r;
}
class HttpMlModelService {
    constructor(baseUrl, timeoutMs = 5000) {
        this.baseUrl = baseUrl;
        this.timeoutMs = timeoutMs;
    }
    async analyze(transaction) {
        const at = new Date();
        const body = (0, mlPayloadMapper_1.toMlPredictPayload)(transaction, at);
        const base = this.baseUrl.replace(/\/$/, "");
        const url = base + "/predict";
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), this.timeoutMs);
        let res;
        try {
            res = await fetch(url, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body),
                signal: controller.signal,
            });
        }
        catch (err) {
            clearTimeout(timer);
            const msg = err instanceof Error ? err.message : String(err);
            console.error("[HttpMlModelService] requête échouée", { url, msg });
            throw err;
        }
        finally {
            clearTimeout(timer);
        }
        if (!res.ok) {
            const text = await res.text().catch(() => "");
            console.error("[HttpMlModelService] HTTP", res.status, text.slice(0, 500));
            throw new Error("ML HTTP " + res.status + ": " + text.slice(0, 200));
        }
        const json = (await res.json());
        const row = extractFirstResult(json);
        const raw = row.risk_score ?? 0;
        const riskScore = typeof raw === "number" && raw <= 1 && raw >= 0
            ? Math.round(raw * 100)
            : Math.round(Math.min(100, Math.max(0, raw)));
        const reasons = [];
        const exp = (row.explanation_text ?? "").trim();
        if (exp)
            reasons.push(exp);
        if (row.decision)
            reasons.push("Décision ML: " + row.decision);
        if (row.risk_level)
            reasons.push("Niveau risque: " + row.risk_level);
        if (reasons.length === 0)
            reasons.push("Analyse ML sans détail");
        return { riskScore, reasons };
    }
}
exports.HttpMlModelService = HttpMlModelService;
