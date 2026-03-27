import { Router } from "express";
import { prisma } from "../config/prisma";
import { AiStatsService } from "../services/ai/AiStatsService";
import { createAiController } from "../controllers/ai.controller";

export const aiRouter = Router();

const aiStatsService = new AiStatsService(prisma);
const controller = createAiController({ aiStatsService });

aiRouter.get("/ai/stats", controller.getStats);
aiRouter.get("/ai/stats/timeline", controller.getTimeline);
aiRouter.get("/ai/stats/distribution", controller.getDistribution);
aiRouter.get("/ai/model-info", controller.getModelInfo);
aiRouter.get("/ai/health", controller.healthCheck);
