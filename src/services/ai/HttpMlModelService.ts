import type { AIModelService, AIAnalyzeResult, AnalyzeTransactionInput } from "./AIModelService";
import { toMlPredictPayload } from "./mlPayloadMapper";

type MlPredictRow = {
  decision?: string;
  risk_score?: number;
  risk_level?: string;
  explanation_text?: string;
};

function extractFirstResult(modelJson: unknown): MlPredictRow {
  if (!modelJson || typeof modelJson !== "object") {
    throw new Error("Réponse ML invalide");
  }
  const root = modelJson as { result?: unknown };
  const r = root.result;
  if (r == null) {
    throw new Error("Réponse ML sans champ result");
  }
  if (Array.isArray(r)) {
    if (r.length === 0) throw new Error("Réponse ML: result vide");
    return r[0] as MlPredictRow;
  }
  return r as MlPredictRow;
}

export class HttpMlModelService implements AIModelService {
  constructor(
    private readonly baseUrl: string,
    private readonly timeoutMs: number = 5000,
  ) {}

  async analyze(transaction: AnalyzeTransactionInput): Promise<AIAnalyzeResult> {
    const at = new Date();
    const body = toMlPredictPayload(transaction, at);
    const base = this.baseUrl.replace(/\/$/, "");
    const url = base + "/predict";

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const start = Date.now();

    let res: Response;
    try {
      res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } catch (err) {
      clearTimeout(timer);
      const msg = err instanceof Error ? err.message : String(err);
      console.error("[HttpMlModelService] requête échouée", { url, msg });
      throw err;
    } finally {
      clearTimeout(timer);
    }

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      console.error("[HttpMlModelService] HTTP", res.status, text.slice(0, 500));
      throw new Error("ML HTTP " + res.status + ": " + text.slice(0, 200));
    }

    const json = (await res.json()) as unknown;
    const aiResponseTimeMs = Date.now() - start;
    const row = extractFirstResult(json);
    const raw = row.risk_score ?? 0;
    const riskScore =
      typeof raw === "number" && raw <= 1 && raw >= 0
        ? Math.round(raw * 100)
        : Math.round(Math.min(100, Math.max(0, raw)));

    const reasons: string[] = [];
    const exp = (row.explanation_text ?? "").trim();
    if (exp) reasons.push(exp);
    if (row.decision) reasons.push("Décision ML: " + row.decision);
    if (row.risk_level) reasons.push("Niveau risque: " + row.risk_level);
    if (reasons.length === 0) reasons.push("Analyse ML sans détail");

    return { riskScore, reasons, aiResponseTimeMs };
  }
}