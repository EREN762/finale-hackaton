import { Router } from "express";
import { createMlController } from "../controllers/ml.controller";
import { RlRetrainService } from "../services/ai/RlRetrainService";
import { AiStatsService } from "../services/ai/AiStatsService";
import { prisma } from "../config/prisma";

export const mlRouter = Router();

const timeout = Number.parseInt(process.env.ML_RETRAIN_TIMEOUT_MS ?? "120000", 10);
const retrainService = new RlRetrainService(
  Number.isFinite(timeout) && timeout > 0 ? timeout : 120000,
);
const aiStatsService = new AiStatsService(prisma);
const controller = createMlController({ retrainService, aiStatsService });

mlRouter.post("/ml/retrain", controller.retrain);
