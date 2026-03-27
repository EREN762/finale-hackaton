"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CDF_PER_USD = void 0;
exports.usdToCdf = usdToCdf;
exports.cdfToUsd = cdfToUsd;
exports.montantsMoyensDepuisCdf = montantsMoyensDepuisCdf;
exports.montantsMoyensDepuisUsd = montantsMoyensDepuisUsd;
exports.ecartRelatifTauxMontantsMoyens = ecartRelatifTauxMontantsMoyens;
exports.assertMontantsMoyensCoherentsAvecTaux = assertMontantsMoyensCoherentsAvecTaux;
/**
 * Taux de change unique pour toute l'application (hackathon).
 * Quand le taux bancaire change, modifier uniquement cette constante.
 *
 * Convention : 1 USD = CDF_PER_USD francs congolais.
 */
exports.CDF_PER_USD = 2200;
/** USD → CDF (montant entier en francs). */
function usdToCdf(usd) {
    return Math.round(usd * exports.CDF_PER_USD);
}
/** CDF → USD (arrondi à 2 décimales). */
function cdfToUsd(cdf) {
    return Math.round((cdf / exports.CDF_PER_USD) * 100) / 100;
}
/** Paire cohérente à partir d'un montant moyen exprimé en CDF. */
function montantsMoyensDepuisCdf(montantMoyenCDF) {
    const cdf = Math.round(montantMoyenCDF);
    return {
        montantMoyenCDF: cdf,
        montantMoyenUSD: cdfToUsd(cdf),
    };
}
/** Paire cohérente à partir d'un montant moyen exprimé en USD. */
function montantsMoyensDepuisUsd(montantMoyenUSD) {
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
function ecartRelatifTauxMontantsMoyens(montantMoyenCDF, montantMoyenUSD) {
    if (montantMoyenUSD <= 0 || montantMoyenCDF <= 0) {
        return Number.POSITIVE_INFINITY;
    }
    const ratioObserve = montantMoyenCDF / montantMoyenUSD;
    return Math.abs(ratioObserve - exports.CDF_PER_USD) / exports.CDF_PER_USD;
}
/**
 * Vérifie que deux montants moyens (souvent arrondis indépendamment par devise)
 * restent compatibles avec le taux configuré (tolérance par défaut ~3 %).
 */
function assertMontantsMoyensCoherentsAvecTaux(montantMoyenCDF, montantMoyenUSD, toleranceRelative = 0.03) {
    const ecart = ecartRelatifTauxMontantsMoyens(montantMoyenCDF, montantMoyenUSD);
    if (ecart > toleranceRelative) {
        throw new Error(`Montants moyens incohérents avec CDF_PER_USD=${exports.CDF_PER_USD}: ` +
            `CDF=${montantMoyenCDF}, USD=${montantMoyenUSD} (écart relatif ${(ecart * 100).toFixed(2)} % > ${(toleranceRelative * 100).toFixed(1)} %)`);
    }
}
