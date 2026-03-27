import {
  CanalTransaction,
  Devise,
  TypeAppareil,
  TypeCompte,
  TypeReseau,
  TypeTransaction,
} from "@prisma/client";
import {
  AIAnalyzeResult,
  AIModelService,
  AnalyzeTransactionInput,
} from "./AIModelService";

type CityCoord = { lat: number; lon: number };

const CITY_COORDS: Record<string, CityCoord> = {
  KINSHASA: { lat: -4.441931, lon: 15.266293 },
  LUBUMBASHI: { lat: -11.668186, lon: 27.47949 },
  GOMA: { lat: -1.676389, lon: 29.235833 },
  KISANGANI: { lat: 0.516666, lon: 25.2 },
  BUKAVU: { lat: -2.533, lon: 28.868 },
  MATADI: { lat: -5.815, lon: 13.466 },
  "MBUJI-MAYI": { lat: -6.137, lon: 23.588 },
};

function normalizeCity(city?: string | null): string | null {
  if (!city) return null;
  const key = city
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
  return key ? key.replace(/\s+/g, " ").toUpperCase() : null;
}

function toRad(deg: number) {
  return (deg * Math.PI) / 180;
}

function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function isChannelUnusual(typeCompte: TypeCompte, canalTransaction: CanalTransaction): boolean {
  const allowedByAccount: Partial<Record<TypeCompte, CanalTransaction[]>> = {
    ETUDIANT: [CanalTransaction.MOBILE, CanalTransaction.USSD, CanalTransaction.WEB],
    CLASSIQUE: [CanalTransaction.MOBILE, CanalTransaction.USSD, CanalTransaction.WEB],
    PREMIUM: [CanalTransaction.MOBILE, CanalTransaction.WEB, CanalTransaction.POS],
    BUSINESS: [CanalTransaction.WEB, CanalTransaction.AGENCE, CanalTransaction.POS],
  };

  const allowed = allowedByAccount[typeCompte] ?? [];
  if (typeCompte === TypeCompte.PREMIUM || typeCompte === TypeCompte.BUSINESS) {
    return false;
  }

  return allowed.length > 0 && !allowed.includes(canalTransaction);
}

export class SimulatedAIModelService implements AIModelService {
  async analyze(transaction: AnalyzeTransactionInput): Promise<AIAnalyzeResult> {
    const start = Date.now();
    let score = 0;
    const reasons: string[] = [];

    const amountMultiplier = transaction.montantMoyenClient > 0
      ? transaction.amount / transaction.montantMoyenClient
      : 0;
    if (transaction.montantMoyenClient > 0 && amountMultiplier >= 2) {
      score += 20;
      reasons.push("Montant élevé vs moyenne client");
    } else if (transaction.montantMoyenClient > 0 && amountMultiplier >= 1.5) {
      score += 10;
      reasons.push("Montant supérieur à la moyenne client");
    }

    if (transaction.ratioEcartMontant >= 2) {
      score += 20;
      reasons.push("Ratio écart montant anormal");
    } else if (transaction.ratioEcartMontant >= 1.5) {
      score += 10;
      reasons.push("Ratio écart montant élevé");
    }

    if (transaction.nbTransactions1h >= 3) {
      score += 15;
      reasons.push("Fréquence élevée sur 1 heure");
    }
    if (transaction.nbTransactions24h >= 10) {
      score += 15;
      reasons.push("Fréquence élevée sur 24 heures");
    }

    if (transaction.transactionInternationale) {
      score += 20;
      reasons.push("Transaction internationale");
    }

    if (isChannelUnusual(transaction.typeCompte, transaction.canalTransaction)) {
      score += 15;
      reasons.push("Canal inhabituel pour ce profil");
    }

    if (transaction.nouvelAppareil) {
      score += 15;
      reasons.push("Nouvel appareil détecté");
    }

    if (transaction.nouvelleLocalisation) {
      score += 12;
      reasons.push("Nouvelle localisation");
    }

    const fromCityKey = normalizeCity(transaction.villeOrigine);
    const toCityKey = normalizeCity(transaction.villeDestination);

    if (fromCityKey && toCityKey && CITY_COORDS[fromCityKey] && CITY_COORDS[toCityKey]) {
      const from = CITY_COORDS[fromCityKey];
      const to = CITY_COORDS[toCityKey];
      const km = haversineKm(from.lat, from.lon, to.lat, to.lon);
      if (km > 1000 && (transaction.nouvelleLocalisation || transaction.nbTransactions1h >= 1)) {
        score += 25;
        reasons.push("Activité impossible géographiquement (distance Haversine élevée)");
      }
    }

    if (transaction.ratioEcartMontant >= 2.5) {
      score += 10;
      reasons.push("Ratio montant anormal (anomalie forte)");
    }

    if (
      (transaction.typeCompte === TypeCompte.CLASSIQUE ||
        transaction.typeCompte === TypeCompte.ETUDIANT) &&
      ([
        CanalTransaction.POS,
        CanalTransaction.GAB,
        CanalTransaction.AGENCE,
      ] as CanalTransaction[]).includes(transaction.canalTransaction)
    ) {
      score += 10;
      reasons.push("Canal très atypique pour ce profil (classique / étudiant)");
    }

    if (transaction.transactionInternationale && transaction.canalTransaction === CanalTransaction.MOBILE) {
      score += 5;
      reasons.push("International via canal mobile (pattern à risque)");
    }

    if (transaction.nouvelAppareil && transaction.nbTransactions24h >= 8) {
      score += 8;
      reasons.push("Nouvel appareil + activité élevée sur 24h");
    }

    if (transaction.nouvelleLocalisation && amountMultiplier >= 1.5) {
      score += 7;
      reasons.push("Nouvelle localisation + montant supérieur à la moyenne");
    }

    if (transaction.nbTransactions1h >= 5) {
      score += 8;
      reasons.push("Fréquence extrêmement élevée sur 1 heure");
    }

    const riskScore = clamp(Math.round(score), 0, 100);
    return { riskScore, reasons, aiResponseTimeMs: Date.now() - start };
  }
}