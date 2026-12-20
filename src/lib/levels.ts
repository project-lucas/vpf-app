/**
 * Niveaux de championnat FFBB, du plus bas au plus haut : départemental
 * (D4 → D1), régional (R3 → R1), national (N3 → N1). Sert deux fois :
 * le niveau du joueur (`players.level`, posé par lui ou par son coach) et le
 * niveau de l'équipe affrontée sur la feuille de match
 * (`match_stats.opponent_level`, pré-rempli avec le niveau du joueur).
 * La liste est dupliquée dans la contrainte SQL (0053) : en ajouter un ici =
 * une nouvelle migration qui élargit le check.
 */
export const LEVELS = ["D4", "D3", "D2", "D1", "R3", "R2", "R1", "N3", "N2", "N1"] as const;

export type Level = (typeof LEVELS)[number];

export const LEVEL_GROUPS: { label: string; levels: Level[] }[] = [
  { label: "Départemental", levels: ["D4", "D3", "D2", "D1"] },
  { label: "Régional", levels: ["R3", "R2", "R1"] },
  { label: "National", levels: ["N3", "N2", "N1"] },
];

export function isLevel(value: unknown): value is Level {
  return typeof value === "string" && (LEVELS as readonly string[]).includes(value);
}

export function toLevel(value: unknown): Level | null {
  return isLevel(value) ? value : null;
}

/** Rang d'un niveau : plus il est grand, plus le niveau est haut. */
export function levelRank(level: Level): number {
  return LEVELS.indexOf(level);
}
