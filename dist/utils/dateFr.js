"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.jourTransactionFr = jourTransactionFr;
exports.heureTransaction = heureTransaction;
const JOURS_FR = [
    "Dimanche",
    "Lundi",
    "Mardi",
    "Mercredi",
    "Jeudi",
    "Vendredi",
    "Samedi",
];
/** Jour de la semaine en français (API Python). */
function jourTransactionFr(d) {
    return JOURS_FR[d.getDay()];
}
/** Heure locale 0-23 */
function heureTransaction(d) {
    return d.getHours();
}
