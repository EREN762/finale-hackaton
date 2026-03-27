import { TransactionStatus, TypeCompte } from "@prisma/client";
import { AIModelService } from "../ai/AIModelService";
import { haversineKm } from "../../utils/geo";

export type FraudDecision = {
  riskScore: number;
  status: TransactionStatus;
  reasons: string[];
  requiresManualReview: boolean;
  aiResponseTimeMs: number;
};

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function thresholdsForAccountType(typeCompte: TypeCompte): { okMax: number; verifyMax: number } {
  switch (typeCompte) {
    case TypeCompte.ETUDIANT:
      return { okMax: 33, verifyMax: 62 };
    case TypeCompte.CLASSIQUE:
      return { okMax: 37, verifyMax: 67 };
    case TypeCompte.PREMIUM:
      return { okMax: 45, verifyMax: 75 };
    case TypeCompte.BUSINESS:
      return { okMax: 40, verifyMax: 70 };
  }
}

function decisionFromScore(score: number, typeCompte: TypeCompte): TransactionStatus {
  const { okMax, verifyMax } = thresholdsForAccountType(typeCompte);
  if (score < okMax) return TransactionStatus.OK;
  if (score <= verifyMax) return TransactionStatus.VERIFY;
  return TransactionStatus.BLOCK;
}

export class FraudDetectionService {
  constructor(private readonly aiModelService: AIModelService) {}

  async evaluate(
    transaction: Parameters<AIModelService["analyze"]>[0],
    geoContext?: {
      lastLatitude?: number | null;
      lastLongitude?: number | null;
      lastSeenAt?: Date | null;
      currentTimestamp?: Date;
      hasTravelDeclaration?: boolean;
    },
  ): Promise<FraudDecision> {
    const { riskScore: aiScore, reasons: aiReasons, aiResponseTimeMs } = await this.aiModelService.analyze(transaction);
    let score = clamp(aiScore, 0, 100);
    const reasons = [...aiReasons];

    if (transaction.typeCompte === TypeCompte.BUSINESS && transaction.montantMoyenClient > 0) {
      const mult = transaction.amount / transaction.montantMoyenClient;
      if (mult >= 2.5) {
        score = Math.min(100, score + 8);
        reasons.push("Profil entreprise: volume anormal vs habitudes — contrôle renforcé");
      }
    }

    score = clamp(score, 0, 100);
    let status = decisionFromScore(score, transaction.typeCompte);
    let requiresManualReview = false;

    const sensible =
      transaction.typeCompte === TypeCompte.PREMIUM ||
      transaction.typeCompte === TypeCompte.BUSINESS;
    if (sensible && status === TransactionStatus.BLOCK) {
      status = TransactionStatus.VERIFY;
      requiresManualReview = true;
      reasons.push("Client VIP / entreprise: blocage auto évité — revue manuelle requise");
    } else if (sensible && status === TransactionStatus.VERIFY) {
      requiresManualReview = true;
    }

    if (
      geoContext?.lastLatitude != null &&
      geoContext.lastLongitude != null &&
      geoContext.lastSeenAt != null
    ) {
      const distanceKm = haversineKm(
        geoContext.lastLatitude,
        geoContext.lastLongitude,
        transaction.latitude,
        transaction.longitude,
      );
      const nowTs = geoContext.currentTimestamp ?? new Date();
      const deltaMinutes =
        (nowTs.getTime() - geoContext.lastSeenAt.getTime()) / (1000 * 60);

      if (distanceKm > 1000 && deltaMinutes >= 0 && deltaMinutes <= 120) {
        if (geoContext.hasTravelDeclaration) {
          reasons.push("Déplacement géographique important détecté mais couvert par une déclaration de voyage");
          status = TransactionStatus.VERIFY;
          requiresManualReview = false;
          return {
            riskScore: clamp(score + 10, 0, 100),
            status,
            reasons,
            requiresManualReview,
            aiResponseTimeMs,
          };
        }

        return {
          riskScore: 100,
          status: TransactionStatus.BLOCK,
          reasons: [
            ...reasons,
            "Fraude géographique probable: distance très grande en temps très court",
          ],
          requiresManualReview: false,
          aiResponseTimeMs,
        };
      }
    }

    if (geoContext?.hasTravelDeclaration && transaction.nouvelleLocalisation) {
      const bonus = Math.max(0, score - 5);
      if (bonus < score) {
        score = bonus;
        reasons.push("Déclaration de voyage active — bonus de confiance sur nouvelle localisation");
      }
    }

    return {
      riskScore: score,
      status: decisionFromScore(score, transaction.typeCompte),
      reasons,
      requiresManualReview,
      aiResponseTimeMs,
    };
  }
}