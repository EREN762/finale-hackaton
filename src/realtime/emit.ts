import { getRealtimeIO } from "./io";

export type TransactionScoredPayload = {
  transactionId: string;
  userId: string;
  riskScore: number;
  status: string;
  reasons: string[];
  requiresManualReview: boolean;
};

/** Diffusion à tous les abonnés Socket.IO (filtrer par userId côté client si besoin). */
export function emitTransactionScored(payload: TransactionScoredPayload) {
  getRealtimeIO()?.emit("transaction:scored", payload);
}

export type PremiumFraudAlertPayload = {
  transactionId: string;
  userId: string;
  userName: string | null;
  email: string | null;
  amount: number;
  devise: string;
  riskScore: number;
  reasons: string[];
  requiresManualReview: boolean;
  timestamp: string;
};

/** Notification destinée au dashboard banquier lors d'une alerte fraude premium. */
export function emitPremiumFraudAlert(payload: PremiumFraudAlertPayload) {
  getRealtimeIO()?.emit("premium:fraud-alert", payload);
}

export type TransactionVerifiedPayload = {
  transactionId: string;
  userId: string;
  previousStatus: string;
  newStatus: "VERIFIED_BY_USER";
};

/** Emis quand un utilisateur confirme une transaction VERIFY via OTP. */
export function emitTransactionVerified(payload: TransactionVerifiedPayload) {
  getRealtimeIO()?.emit("transaction:verified", payload);
}

export type AiStatsUpdatedPayload = {
  totalTransactions: number;
  lastRiskScore: number;
  lastStatus: string;
  lastResponseTimeMs: number;
  todayCount: number;
  timestamp: string;
};

/** Resume leger emis apres chaque analyse pour rafraichir le dashboard IA en temps reel. */
export function emitAiStatsUpdated(payload: AiStatsUpdatedPayload) {
  getRealtimeIO()?.emit("ai:stats-updated", payload);
}

export type DisputeOpenedPayload = {
  disputeId: string;
  transactionId: string;
  userId: string;
  reason: string;
  timestamp: string;
};

export function emitDisputeOpened(payload: DisputeOpenedPayload) {
  getRealtimeIO()?.emit("dispute:opened", payload);
}

export type DisputeUpdatedPayload = {
  disputeId: string;
  transactionId: string;
  userId: string;
  newStatus: string;
  resolution: string | null;
  timestamp: string;
};

export function emitDisputeUpdated(payload: DisputeUpdatedPayload) {
  getRealtimeIO()?.emit("dispute:updated", payload);
}

export type AccountFrozenPayload = {
  userId: string;
  reason: string;
  timestamp: string;
};

export function emitAccountFrozen(payload: AccountFrozenPayload) {
  getRealtimeIO()?.emit("account:frozen", payload);
}

export type AccountUnfrozenPayload = {
  userId: string;
  timestamp: string;
};

export function emitAccountUnfrozen(payload: AccountUnfrozenPayload) {
  getRealtimeIO()?.emit("account:unfrozen", payload);
}
