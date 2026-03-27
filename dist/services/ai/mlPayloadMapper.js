"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.accountTypeToSegmentClientMl = accountTypeToSegmentClientMl;
exports.amountToUsd = amountToUsd;
exports.toMlPredictPayload = toMlPredictPayload;
const client_1 = require("@prisma/client");
const fx_1 = require("../../config/fx");
const dateFr_1 = require("../../utils/dateFr");
/**
 * Codes segment_client pour POST /predict (equipe data science).
 * 0 = etudiant/low, 1 = salarie/classique, 2 = premium VIP, 3 = business/commercant.
 */
function accountTypeToSegmentClientMl(typeCompte) {
    switch (typeCompte) {
        case client_1.TypeCompte.ETUDIANT:
            return 0;
        case client_1.TypeCompte.CLASSIQUE:
            return 1;
        case client_1.TypeCompte.PREMIUM:
            return 2;
        case client_1.TypeCompte.BUSINESS:
            return 3;
    }
}
function amountToUsd(amount, devise) {
    if (devise === client_1.Devise.USD) {
        return Math.round(amount * 100) / 100;
    }
    return (0, fx_1.cdfToUsd)(amount);
}
function toMlPredictPayload(input, at = new Date()) {
    const montant_usd = amountToUsd(input.amount, input.devise);
    return {
        ratio_ecart_montant: input.ratioEcartMontant,
        montant_usd,
        nb_transactions_1h: input.nbTransactions1h,
        nb_transactions_24h: input.nbTransactions24h,
        transaction_internationale: input.transactionInternationale ? 1 : 0,
        nouvelle_localisation: input.nouvelleLocalisation ? 1 : 0,
        nouveau_telephone: input.nouvelAppareil ? 1 : 0,
        segment_client: accountTypeToSegmentClientMl(input.typeCompte),
        heure_transaction: (0, dateFr_1.heureTransaction)(at),
        jour_transaction: (0, dateFr_1.jourTransactionFr)(at),
        id_client: input.userId,
        ville_origine: input.villeOrigine ?? undefined,
        ville_destination: input.villeDestination ?? undefined,
        pays_destination: input.paysDestination ?? undefined,
    };
}
