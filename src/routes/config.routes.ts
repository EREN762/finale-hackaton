import { Router } from "express";
import {
  API_BASE_URL,
  API_VERSIONED_URL,
  API_VERSION,
  PUBLIC_BASE_URL,
  API_PREFIX,
} from "../config/publicApi";

export const configRouter = Router();

configRouter.get("/config", (_req, res) => {
  return res.status(200).json({
    apiBaseUrl: API_BASE_URL,
    apiVersionedUrl: API_VERSIONED_URL,
    apiVersion: API_VERSION,
    publicBaseUrl: PUBLIC_BASE_URL,
    apiPrefix: API_PREFIX,
    socketPath: "/socket.io",
    socketUrl: PUBLIC_BASE_URL,
    docs: `${API_BASE_URL}/api-docs`,
    endpoints: {
      transactions:     `${API_VERSIONED_URL}/transactions`,
      statuses:         `${API_VERSIONED_URL}/transactions/statuses`,
      auth:             `${API_VERSIONED_URL}/auth/login-or-register`,
      seedDemo:         `${API_VERSIONED_URL}/users/seed-demo`,
      locations:        `${API_VERSIONED_URL}/locations`,
      simulateLocation: `${API_VERSIONED_URL}/users/:id/simulate-location`,
      mlRetrain:        `${API_VERSIONED_URL}/ml/retrain`,
      aiStats:          `${API_VERSIONED_URL}/ai/stats`,
      aiTimeline:       `${API_VERSIONED_URL}/ai/stats/timeline`,
      aiDistribution:   `${API_VERSIONED_URL}/ai/stats/distribution`,
      aiModelInfo:      `${API_VERSIONED_URL}/ai/model-info`,
      aiHealth:         `${API_VERSIONED_URL}/ai/health`,
      disputes:         `${API_VERSIONED_URL}/disputes`,
      disputeStats:     `${API_VERSIONED_URL}/disputes/stats`,
      transactionTrace: `${API_VERSIONED_URL}/transactions/:id/trace`,
      freezeAccount:    `${API_VERSIONED_URL}/users/:id/freeze`,
      unfreezeAccount:  `${API_VERSIONED_URL}/users/:id/unfreeze`,
      declareTravel:    `${API_VERSIONED_URL}/users/:id/declare-travel`,
      listTravel:       `${API_VERSIONED_URL}/users/:id/travel`,
      activeTravel:     `${API_VERSIONED_URL}/users/:id/travel/active`,
      cancelTravel:     `${API_VERSIONED_URL}/users/:id/travel/:declarationId/cancel`,
    },
  });
});
