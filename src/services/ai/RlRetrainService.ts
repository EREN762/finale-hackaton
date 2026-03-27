import { setLastRetrainAt } from "./AiStatsService";

type FeedbackItem = {
  transactionId: string;
  riskScore: number;
  aiStatus: string;
  userFeedback: "NOT_FRAUD" | "FRAUD";
  features: Record<string, unknown>;
};

type RetrainParams = {
  initiatedBy?: string;
  source?: string;
  feedbackData?: FeedbackItem[];
};

export type RetrainResult = {
  ok: boolean;
  mode: "remote";
  endpoint: string;
  startedAt: string;
  upstream: unknown;
  feedbackSent: number;
};

export class RlRetrainService {
  constructor(
    private readonly timeoutMs: number = 120000,
  ) {}

  private resolveEndpoint(): string {
    const explicit = process.env.ML_RETRAIN_URL?.trim();
    if (explicit) return explicit;

    const base = process.env.ML_SERVICE_URL?.trim();
    if (!base) {
      throw new Error("ML_RETRAIN_URL ou ML_SERVICE_URL requis pour le re-entrainement");
    }
    return `${base.replace(/\/$/, "")}/retrain`;
  }

  async trigger(params: RetrainParams): Promise<RetrainResult> {
    const endpoint = this.resolveEndpoint();
    const startedAt = new Date().toISOString();
    const feedbackData = params.feedbackData ?? [];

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
          feedbackData,
          feedbackCount: feedbackData.length,
          sinceLastRetrain: startedAt,
        }),
        signal: controller.signal,
      });

      const asText = await response.text();
      let upstream: unknown = asText;
      try {
        upstream = asText ? JSON.parse(asText) : null;
      } catch {
        // texte brut conservé
      }

      if (!response.ok) {
        throw new Error(`Re-entrainement distant a échoué (${response.status})`);
      }

      setLastRetrainAt(startedAt);

      return {
        ok: true,
        mode: "remote",
        endpoint,
        startedAt,
        upstream,
        feedbackSent: feedbackData.length,
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
