import type { AIModelService, AIAnalyzeResult, AnalyzeTransactionInput } from "./AIModelService";

export class AiModelWithFallback implements AIModelService {
  constructor(
    private readonly primary: AIModelService,
    private readonly fallback: AIModelService,
  ) {}

  async analyze(transaction: AnalyzeTransactionInput): Promise<AIAnalyzeResult> {
    try {
      return await this.primary.analyze(transaction);
    } catch (err) {
      const enabled = process.env.ML_FALLBACK_SIMULATED === "true";
      if (!enabled) throw err;
      console.warn("[AiModelWithFallback] ML indisponible, simulateur", err);
      const result = await this.fallback.analyze(transaction);
      return { ...result, aiResponseTimeMs: result.aiResponseTimeMs };
    }
  }
}