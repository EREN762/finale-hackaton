import { Devise, TypeCompte } from "@prisma/client";
import { cdfToUsd } from "../../config/fx";
import type { AnalyzeTransactionInput } from "./AIModelService";
import { heureTransaction, jourTransactionFr } from "../../utils/dateFr";

/**
 * Codes segment_client pour POST /predict (equipe data science).
 * 0 = etudiant/low, 1 = salarie/classique, 2 = premium VIP, 3 = business/commercant.
 */
export function accountTypeToSegmentClientMl(typeCompte: TypeCompte): 0 | 1 | 2 | 3 {
  switch (typeCompte) {
    case TypeCompte.ETUDIANT:
      return 0;
    case TypeCompte.CLASSIQUE:
      return 1;
    case TypeCompte.PREMIUM:
      return 2;
    case TypeCompte.BUSINESS:
      return 3;
  }
}

export function amountToUsd(amount: number, devise: Devise): number {
  if (devise === Devise.USD) {
    return Math.round(amount * 100) / 100;
  }
  return cdfToUsd(amount);
}

export function toMlPredictPayload(
  input: AnalyzeTransactionInput,
  at: Date = new Date(),
): Record<string, unknown> {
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
    heure_transaction: heureTransaction(at),
    jour_transaction: jourTransactionFr(at),
    id_client: input.userId,
    ville_origine: input.villeOrigine ?? undefined,
    ville_destination: input.villeDestination ?? undefined,
    pays_destination: input.paysDestination ?? undefined,
  };
}