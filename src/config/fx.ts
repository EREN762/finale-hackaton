/**
 * Taux de change unique pour toute l'application (hackathon).
 * Quand le taux bancaire change, modifier uniquement cette constante.
 *
 * Convention : 1 USD = CDF_PER_USD francs congolais.
 */
export const CDF_PER_USD = 2200;

/** USD → CDF (montant entier en francs). */
export function usdToCdf(usd: number): number {
  return Math.round(usd * CDF_PER_USD);
}

/** CDF → USD (arrondi à 2 décimales). */
export function cdfToUsd(cdf: number): number {
  return Math.round((cdf / CDF_PER_USD) * 100) / 100;
}

/** Paire cohérente à partir d'un montant moyen exprimé en CDF. */
export function montantsMoyensDepuisCdf(montantMoyenCDF: number): {
  montantMoyenCDF: number;
  montantMoyenUSD: number;
} {
  const cdf = Math.round(montantMoyenCDF);
  return {
    montantMoyenCDF: cdf,
    montantMoyenUSD: cdfToUsd(cdf),
  };
}

/** Paire cohérente à partir d'un montant moyen exprimé en USD. */
export function montantsMoyensDepuisUsd(montantMoyenUSD: number): {
  montantMoyenCDF: number;
  montantMoyenUSD: number;
} {
  const usd = Math.round(montantMoyenUSD * 100) / 100;
  return {
    montantMoyenCDF: usdToCdf(usd),
    montantMoyenUSD: usd,
  };
}

/**
 * Écart relatif entre le ratio CDF/USD observé et le taux officiel config.
 * Utile pour valider des montants moyens saisis séparément (stats banque).
 */
export function ecartRelatifTauxMontantsMoyens(
  montantMoyenCDF: number,
  montantMoyenUSD: number,
): number {
  if (montantMoyenUSD <= 0 || montantMoyenCDF <= 0) {
    return Number.POSITIVE_INFINITY;
  }
  const ratioObserve = montantMoyenCDF / montantMoyenUSD;
  return Math.abs(ratioObserve - CDF_PER_USD) / CDF_PER_USD;
}

/**
 * Vérifie que deux montants moyens (souvent arrondis indépendamment par devise)
 * restent compatibles avec le taux configuré (tolérance par défaut ~3 %).
 */
export function assertMontantsMoyensCoherentsAvecTaux(
  montantMoyenCDF: number,
  montantMoyenUSD: number,
  toleranceRelative = 0.03,
): void {
  const ecart = ecartRelatifTauxMontantsMoyens(montantMoyenCDF, montantMoyenUSD);
  if (ecart > toleranceRelative) {
    throw new Error(
      `Montants moyens incohérents avec CDF_PER_USD=${CDF_PER_USD}: ` +
        `CDF=${montantMoyenCDF}, USD=${montantMoyenUSD} (écart relatif ${(ecart * 100).toFixed(2)} % > ${(toleranceRelative * 100).toFixed(1)} %)`,
    );
  }
}
