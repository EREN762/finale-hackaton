"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FraudDetectionService = void 0;
const client_1 = require("@prisma/client");
const geo_1 = require("../../utils/geo");
function clamp(n, min, max) {
    return Math.max(min, Math.min(max, n));
}
function thresholdsForAccountType(typeCompte) {
    switch (typeCompte) {
        case client_1.TypeCompte.ETUDIANT:
            return { okMax: 33, verifyMax: 62 };
        case client_1.TypeCompte.CLASSIQUE:
            return { okMax: 37, verifyMax: 67 };
        case client_1.TypeCompte.PREMIUM:
            return { okMax: 45, verifyMax: 75 };
        case client_1.TypeCompte.BUSINESS:
            return { okMax: 40, verifyMax: 70 };
    }
}
function decisionFromScore(score, typeCompte) {
    const { okMax, verifyMax } = thresholdsForAccountType(typeCompte);
    if (score < okMax)
        return client_1.TransactionStatus.OK;
    if (score <= verifyMax)
        return client_1.TransactionStatus.VERIFY;
    return client_1.TransactionStatus.BLOCK;
}
class FraudDetectionService {
    constructor(aiModelService) {
        this.aiModelService = aiModelService;
    }
    async evaluate(transaction, geoContext) {
        const { riskScore: aiScore, reasons: aiReasons } = await this.aiModelService.analyze(transaction);
        let score = clamp(aiScore, 0, 100);
        const reasons = [...aiReasons];
        if (transaction.typeCompte === client_1.TypeCompte.BUSINESS && transaction.montantMoyenClient > 0) {
            const mult = transaction.amount / transaction.montantMoyenClient;
            if (mult >= 2.5) {
                score = Math.min(100, score + 8);
                reasons.push("Profil entreprise: volume anormal vs habitudes — contrôle renforcé");
            }
        }
        score = clamp(score, 0, 100);
        let status = decisionFromScore(score, transaction.typeCompte);
        let requiresManualReview = false;
        const sensible = transaction.typeCompte === client_1.TypeCompte.PREMIUM ||
            transaction.typeCompte === client_1.TypeCompte.BUSINESS;
        if (sensible && status === client_1.TransactionStatus.BLOCK) {
            status = client_1.TransactionStatus.VERIFY;
            requiresManualReview = true;
            reasons.push("Client VIP / entreprise: blocage auto évité — revue manuelle requise");
        }
        else if (sensible && status === client_1.TransactionStatus.VERIFY) {
            requiresManualReview = true;
        }
        if (geoContext?.lastLatitude != null &&
            geoContext.lastLongitude != null &&
            geoContext.lastSeenAt != null) {
            const distanceKm = (0, geo_1.haversineKm)(geoContext.lastLatitude, geoContext.lastLongitude, transaction.latitude, transaction.longitude);
            const nowTs = geoContext.currentTimestamp ?? new Date();
            const deltaMinutes = (nowTs.getTime() - geoContext.lastSeenAt.getTime()) / (1000 * 60);
            if (distanceKm > 1000 && deltaMinutes >= 0 && deltaMinutes <= 120) {
                return {
                    riskScore: 100,
                    status: client_1.TransactionStatus.BLOCK,
                    reasons: [
                        ...reasons,
                        "Fraude géographique probable: distance très grande en temps très court",
                    ],
                    requiresManualReview: false,
                };
            }
        }
        return {
            riskScore: score,
            status,
            reasons,
            requiresManualReview,
        };
    }
}
exports.FraudDetectionService = FraudDetectionService;
