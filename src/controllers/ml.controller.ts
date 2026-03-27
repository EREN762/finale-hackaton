import type { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { RlRetrainService } from "../services/ai/RlRetrainService";
import type { AiStatsService } from "../services/ai/AiStatsService";
import { getLastRetrainAt } from "../services/ai/AiStatsService";

const RetrainInputSchema = z.object({
  initiatedBy: z.string().optional(),
  source: z.string().optional(),
});

export function createMlController(deps: {
  retrainService: RlRetrainService;
  aiStatsService: AiStatsService;
}) {
  const retrain = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = RetrainInputSchema.parse(req.body ?? {});
      const feedbackData = await deps.aiStatsService.getFeedbackData();

      const result = await deps.retrainService.trigger({
        ...input,
        feedbackData,
      });

      return res.status(202).json({
        ok: true,
        message: `Re-entrainement déclenché avec ${result.feedbackSent} données de feedback`,
        feedbackSent: result.feedbackSent,
        lastRetrainAt: getLastRetrainAt(),
        mode: result.mode,
        endpoint: result.endpoint,
        upstream: result.upstream,
      });
    } catch (error) {
      return next(error);
    }
  };

  return { retrain };
}
