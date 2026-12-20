import type { MatchStat } from "@/lib/types";
import { levelRank, toLevel, type Level } from "@/lib/levels";

/**
 * Carte de tirs : le récap de TOUTES les feuilles de match d'un joueur.
 *
 * La feuille compte des paniers MARQUÉS par catégorie (« 3 pts réussis »,
 * « 2 pts int. réussis », « 2 pts ext. réussis », « LF réussis » — pas de tirs
 * ratés, cf. 0015). On convertit en points (3 → ×3, 2 pts → ×2, LF → ×1) :
 * le pourcentage d'une catégorie est sa part des POINTS marqués, les quatre
 * font 100 %, et leurs points par match font la moyenne de points. Jamais une
 * adresse. Rien n'est stocké : tout se recalcule depuis `match_stats`.
 */

export type ZoneKey = "paint" | "mid" | "three" | "ft";

export const ZONES: Record<ZoneKey, { label: string; short: string; value: 1 | 2 | 3 }> = {
  paint: { label: "Raquette", short: "Raquette", value: 2 },
  mid: { label: "2 pts hors raquette", short: "2 pts ext.", value: 2 },
  three: { label: "3 pts", short: "3 pts", value: 3 },
  ft: { label: "Lancers francs", short: "LF", value: 1 },
};

export const ZONE_ORDER: ZoneKey[] = ["paint", "mid", "three", "ft"];

/**
 * Une couleur par catégorie, la même partout (terrain, barres, légende,
 * joueur et staff) : rouge la raquette, orange le 2 pts extérieur, marron le
 * 3 pts, sable doré les lancers francs (la ligne de LF sur le terrain).
 */
export const ZONE_COLORS: Record<ZoneKey, string> = {
  paint: "#c0392b",
  mid: "#e67e22",
  three: "#7b4a2b",
  ft: "#d9a94e",
};

/**
 * Côté joueur, les couleurs de la charte (le tricolore du site et l'or) :
 * rouge la raquette, bleu le 2 pts extérieur, navy le 3 pts, or les lancers.
 */
export const ZONE_COLORS_JOUEUR: Record<ZoneKey, string> = {
  paint: "#e3202f",
  mid: "#165ce0",
  three: "#0a1230",
  ft: "#d9a441",
};

export interface ZoneSummary {
  /** paniers marqués dans la catégorie, tous matchs confondus */
  made: number;
  /** points marqués dans la catégorie, tous matchs confondus */
  points: number;
  /** part des points marqués, 0 → 1 */
  share: number;
  /** paniers marqués par match */
  madePerMatch: number;
  /** points marqués par match dans la catégorie */
  pointsPerMatch: number;
}

export interface MatchShooting {
  id: string;
  date: string;
  /** niveau de l'équipe affrontée (null sur les anciennes feuilles) */
  opponentLevel: Level | null;
  /** total du match : somme des quatre catégories */
  points: number;
  /** points par catégorie sur ce match */
  byZone: Record<ZoneKey, number>;
}

export interface ShootingSummary {
  matches: number;
  firstDate: string;
  lastDate: string;
  pointsPerMatch: number;
  minutesPerMatch: number;
  foulsPerMatch: number;
  totalPoints: number;
  zones: Record<ZoneKey, ZoneSummary>;
  /** catégorie qui rapporte le plus de points (null sans point) */
  hotZone: ZoneKey | null;
  /** chronologique, du plus ancien au plus récent */
  perMatch: MatchShooting[];
  /** moyennes par niveau affronté, du plus haut au plus bas (feuilles sans niveau exclues) */
  byLevel: LevelSummary[];
}

export interface LevelSummary {
  level: Level;
  matches: number;
  pointsPerMatch: number;
  minutesPerMatch: number;
}

type ShootingInput = Pick<
  MatchStat,
  | "id"
  | "match_date"
  | "opponent_level"
  | "minutes"
  | "fouls"
  | "twos_inside_made"
  | "twos_outside_made"
  | "threes_made"
  | "free_throws_made"
>;

const sum = (values: number[]): number => values.reduce((a, b) => a + b, 0);

/** Paniers marqués par catégorie, tels que saisis sur la feuille. */
function madeByZone(m: ShootingInput): Record<ZoneKey, number> {
  return {
    paint: m.twos_inside_made,
    mid: m.twos_outside_made,
    three: m.threes_made,
    ft: m.free_throws_made,
  };
}

/** Paniers → points : 3 réussis à 3 pts = 9 pts, 5 réussis à 2 pts = 10 pts, 1 LF = 1 pt. */
function pointsByZone(made: Record<ZoneKey, number>): Record<ZoneKey, number> {
  return {
    paint: made.paint * ZONES.paint.value,
    mid: made.mid * ZONES.mid.value,
    three: made.three * ZONES.three.value,
    ft: made.ft * ZONES.ft.value,
  };
}

export function summarizeShooting(matches: ShootingInput[]): ShootingSummary | null {
  if (matches.length === 0) return null;

  const chrono = [...matches].sort((a, b) => a.match_date.localeCompare(b.match_date));
  const n = chrono.length;

  const perMatch: MatchShooting[] = chrono.map((m) => {
    const byZone = pointsByZone(madeByZone(m));
    return {
      id: m.id,
      date: m.match_date,
      opponentLevel: toLevel(m.opponent_level),
      points: sum(ZONE_ORDER.map((k) => byZone[k])),
      byZone,
    };
  });

  const made = Object.fromEntries(
    ZONE_ORDER.map((k) => [k, sum(chrono.map((m) => madeByZone(m)[k]))])
  ) as Record<ZoneKey, number>;
  const points = pointsByZone(made);
  const totalPoints = sum(ZONE_ORDER.map((k) => points[k]));

  const zones = Object.fromEntries(
    ZONE_ORDER.map((k) => [
      k,
      {
        made: made[k],
        points: points[k],
        share: totalPoints > 0 ? points[k] / totalPoints : 0,
        madePerMatch: made[k] / n,
        pointsPerMatch: points[k] / n,
      },
    ])
  ) as Record<ZoneKey, ZoneSummary>;

  const hotZone =
    totalPoints === 0
      ? null
      : ZONE_ORDER.reduce((best, k) => (points[k] > points[best] ? k : best), ZONE_ORDER[0]);

  const levels = new Map<Level, { matches: number; points: number; minutes: number }>();
  chrono.forEach((m, i) => {
    const level = perMatch[i].opponentLevel;
    if (!level) return;
    const acc = levels.get(level) ?? { matches: 0, points: 0, minutes: 0 };
    levels.set(level, {
      matches: acc.matches + 1,
      points: acc.points + perMatch[i].points,
      minutes: acc.minutes + m.minutes,
    });
  });
  const byLevel: LevelSummary[] = [...levels.entries()]
    .sort(([a], [b]) => levelRank(b) - levelRank(a))
    .map(([level, acc]) => ({
      level,
      matches: acc.matches,
      pointsPerMatch: acc.points / acc.matches,
      minutesPerMatch: acc.minutes / acc.matches,
    }));

  return {
    matches: n,
    firstDate: chrono[0].match_date,
    lastDate: chrono[n - 1].match_date,
    pointsPerMatch: totalPoints / n,
    minutesPerMatch: sum(chrono.map((m) => m.minutes)) / n,
    foulsPerMatch: sum(chrono.map((m) => m.fouls)) / n,
    totalPoints,
    zones,
    hotZone,
    perMatch,
    byLevel,
  };
}

/** « 4,2 » — une décimale, virgule française, sans « ,0 » inutile. */
export function formatAvg(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1).replace(".", ",");
}

/** Arrondit des parts (0 → 1) en pourcentages entiers qui totalisent 100. */
export function roundedShares(shares: Record<ZoneKey, number>): Record<ZoneKey, number> {
  const empty = { paint: 0, mid: 0, three: 0, ft: 0 };
  if (sum(ZONE_ORDER.map((k) => shares[k])) === 0) return empty;
  const raw = ZONE_ORDER.map((k) => ({ k, v: shares[k] * 100, f: Math.floor(shares[k] * 100) }));
  const result = Object.fromEntries(raw.map((r) => [r.k, r.f])) as Record<ZoneKey, number>;
  let rest = 100 - sum(raw.map((r) => r.f));
  for (const r of [...raw].sort((a, b) => b.v - b.f - (a.v - a.f))) {
    if (rest <= 0) break;
    result[r.k] += 1;
    rest -= 1;
  }
  return result;
}
