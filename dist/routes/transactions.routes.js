"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.transactionsRouter = void 0;
const express_1 = require("express");
const prisma_1 = require("../config/prisma");
const transaction_repository_1 = require("../repositories/transaction.repository");
const AiModelWithFallback_1 = require("../services/ai/AiModelWithFallback");
const HttpMlModelService_1 = require("../services/ai/HttpMlModelService");
const SimulatedAIModelService_1 = require("../services/ai/SimulatedAIModelService");
const FraudDetectionService_1 = require("../services/fraud/FraudDetectionService");
const transactions_controller_1 = require("../controllers/transactions.controller");
function createAiModelService() {
    const simulated = new SimulatedAIModelService_1.SimulatedAIModelService();
    const url = process.env.ML_SERVICE_URL?.trim();
    if (!url) {
        console.info("[transactions] ML_SERVICE_URL absent — utilisation du simulateur uniquement");
        return simulated;
    }
    const rawTimeout = process.env.ML_TIMEOUT_MS;
    const parsed = rawTimeout ? Number.parseInt(rawTimeout, 10) : 5000;
    const timeoutMs = Number.isFinite(parsed) && parsed > 0 ? parsed : 5000;
    const http = new HttpMlModelService_1.HttpMlModelService(url, timeoutMs);
    if (process.env.ML_FALLBACK_SIMULATED === "true") {
        console.info("[transactions] ML HTTP + repli simulateur si indisponible");
        return new AiModelWithFallback_1.AiModelWithFallback(http, simulated);
    }
    console.info("[transactions] ML HTTP sans repli simulateur (ML_FALLBACK_SIMULATED!=true)");
    return http;
}
exports.transactionsRouter = (0, express_1.Router)();
const transactionRepository = new transaction_repository_1.TransactionRepository(prisma_1.prisma);
const fraudDetectionService = new FraudDetectionService_1.FraudDetectionService(createAiModelService());
const controller = (0, transactions_controller_1.createTransactionsController)({
    transactionRepository,
    fraudDetectionService,
});
exports.transactionsRouter.post("/transactions", controller.createTransaction);
exports.transactionsRouter.get("/transactions/statuses", controller.listTransactionStatuses);
exports.transactionsRouter.get("/transactions", controller.listTransactions);
exports.transactionsRouter.get("/transactions/:id", controller.getTransactionById);
