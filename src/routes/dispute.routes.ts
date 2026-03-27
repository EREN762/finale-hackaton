import { Router } from "express";
import { prisma } from "../config/prisma";
import { DisputeService } from "../services/dispute/DisputeService";
import { EmailService } from "../services/email/EmailService";
import { createDisputeController } from "../controllers/dispute.controller";

export const disputeRouter = Router();

const disputeService = new DisputeService(prisma);
const emailService = new EmailService();
const controller = createDisputeController({ disputeService, emailService });

disputeRouter.post("/disputes", controller.create);
disputeRouter.get("/disputes", controller.list);
disputeRouter.get("/disputes/stats", controller.getStats);
disputeRouter.get("/disputes/:id", controller.getById);
disputeRouter.patch("/disputes/:id", controller.updateStatus);
