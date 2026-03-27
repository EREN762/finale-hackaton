const JOURS_FR = [
  "Dimanche",
  "Lundi",
  "Mardi",
  "Mercredi",
  "Jeudi",
  "Vendredi",
  "Samedi",
] as const;

/** Jour de la semaine en français (API Python). */
export function jourTransactionFr(d: Date): string {
  return JOURS_FR[d.getDay()];
}

/** Heure locale 0-23 */
export function heureTransaction(d: Date): number {
  return d.getHours();
}
