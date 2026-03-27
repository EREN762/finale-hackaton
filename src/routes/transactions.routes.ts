import { Router } from "express";
import { prisma } from "../config/prisma";
import { TransactionRepository } from "../repositories/transaction.repository";
import type { AIModelService } from "../services/ai/AIModelService";
import { AiModelWithFallback } from "../services/ai/AiModelWithFallback";
import { HttpMlModelService } from "../services/ai/HttpMlModelService";
import { SimulatedAIModelService } from "../services/ai/SimulatedAIModelService";
import { FraudDetectionService } from "../services/fraud/FraudDetectionService";
import { EmailService } from "../services/email/EmailService";
import { OtpService } from "../services/otp/OtpService";
import { createTransactionsController } from "../controllers/transactions.controller";

function createAiModelService(): AIModelService {
  const simulated = new SimulatedAIModelService();
  const url = process.env.ML_SERVICE_URL?.trim();
  if (!url) {
    console.info("[transactions] ML_SERVICE_URL absent — utilisation du simulateur uniquement");
    return simulated;
  }

  const rawTimeout = process.env.ML_TIMEOUT_MS;
  const parsed = rawTimeout ? Number.parseInt(rawTimeout, 10) : 5000;
  const timeoutMs = Number.isFinite(parsed) && parsed > 0 ? parsed : 5000;
  const http = new HttpMlModelService(url, timeoutMs);

  if (process.env.ML_FALLBACK_SIMULATED === "true") {
    console.info("[transactions] ML HTTP + repli simulateur si indisponible");
    return new AiModelWithFallback(http, simulated);
  }

  console.info("[transactions] ML HTTP sans repli simulateur (ML_FALLBACK_SIMULATED!=true)");
  return http;
}

export const transactionsRouter = Router();

const transactionRepository = new TransactionRepository(prisma);
const fraudDetectionService = new FraudDetectionService(createAiModelService());
const emailService = new EmailService();
const otpService = new OtpService(prisma);

const controller = createTransactionsController({
  transactionRepository,
  fraudDetectionService,
  emailService,
  otpService,
});

transactionsRouter.post("/transactions", controller.createTransaction);
transactionsRouter.get("/transactions/statuses", controller.listTransactionStatuses);
transactionsRouter.get("/transactions", controller.listTransactions);
transactionsRouter.get("/transactions/:id/trace", controller.getTransactionTrace);
transactionsRouter.get("/transactions/:id", controller.getTransactionById);
transactionsRouter.post("/transactions/:id/verify-otp", controller.verifyTransactionOtp);
