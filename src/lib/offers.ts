/**
 * Offres VPF — source unique de ce que chaque offre débloque.
 *
 *  * « perf » (offre 1) : toute l'application, sauf l'hygiène de vie et les
 *    fils privés avec les admins.
 *  * « formation » (offre 2) : tout.
 *
 * Deux différences à ce jour : l'hygiène de vie et les fils privés (le joueur
 * formation écrit à chaque admin en plus du fil coach & parents).
 * Tout est écrit en mode formation ; c'est l'offre perf qui RETIRE.
 * Ajouter une restriction = ajouter un helper ici, jamais un test `=== "perf"`
 * disséminé dans les pages.
 *
 * L'offre est choisie par le coach (invitation puis fiche joueur) et stockée
 * sur la fiche joueur (migration 0026). Elle ne conditionne aucune donnée :
 * changer d'offre n'efface rien, l'historique du joueur lui reste acquis.
 */

import type { PlayerOffer } from "@/lib/types";

export const PLAYER_OFFERS: readonly PlayerOffer[] = ["perf", "formation"] as const;

export const OFFER_LABELS: Record<PlayerOffer, string> = {
  perf: "Perf",
  formation: "Formation",
};

/** Ce que le coach lit sous le sélecteur d'offre, pour choisir sans hésiter. */
export const OFFER_HINTS: Record<PlayerOffer, string> = {
  perf: "Toute l'application, sans l'onglet Hygiène de vie.",
  formation: "Tout Perf, plus l'onglet Hygiène de vie.",
};

/** Offre par défaut : une fiche sans offre explicite est une fiche formation. */
export const DEFAULT_OFFER: PlayerOffer = "formation";

/** Normalise une valeur venant de la base ou d'un formulaire. */
export function toOffer(value: unknown): PlayerOffer {
  return value === "perf" ? "perf" : DEFAULT_OFFER;
}

/**
 * Hygiène de vie (onglet joueur + saisie quotidienne) : offre formation.
 */
export function canUseHygiene(offer: PlayerOffer): boolean {
  return offer === "formation";
}


// ---------------------------------------------------------------------------
// Options de l'offre Perf (upsells, migration 0054)
// ---------------------------------------------------------------------------

/**
 * Trois options qui s'ajoutent à l'offre Perf, une, deux ou les trois :
 * Agency (carrière, CV, highlights), Nutrition, Préparation mentale. Le staff
 * les coche dans le tableau de l'accueil ; elles s'affichent en diminutif
 * coloré à côté de la lettre de l'offre. Comme l'offre, rien n'est dérivé
 * d'un paiement et changer une option n'efface aucune donnée.
 */
export type PlayerUpsell = "agency" | "nutrition" | "mental";

export const PLAYER_UPSELLS: readonly PlayerUpsell[] = ["agency", "nutrition", "mental"] as const;

export const UPSELL_INFO: Record<PlayerUpsell, { short: string; label: string; hint: string; color: string }> = {
  agency: { short: "AGY", label: "Agency", hint: "Carrière, CV, highlights", color: "#ea580c" },
  nutrition: { short: "N", label: "Nutrition", hint: "Suivi nutrition", color: "#16a34a" },
  mental: { short: "M", label: "Préparation mentale", hint: "Préparation mentale", color: "#7c3aed" },
};

/** Les options ne se prennent qu'en plus de l'offre Perf. */
export function canHaveUpsells(offer: PlayerOffer): boolean {
  return offer === "perf";
}

/** Normalise une liste venant de la base ou d'un formulaire (ordre fixe, sans doublon). */
export function toUpsells(value: unknown): PlayerUpsell[] {
  if (!Array.isArray(value)) return [];
  return PLAYER_UPSELLS.filter((u) => value.includes(u));
}
