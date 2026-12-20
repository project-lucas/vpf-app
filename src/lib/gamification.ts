import { addDays } from "./dates";
import type { EventType, MatchStat } from "./types";

// ---------------------------------------------------------------------------
// XP et niveaux — tout est dérivé des données existantes, rien n'est stocké.
// ---------------------------------------------------------------------------

export const XP_VALUES = {
  eventDone: 10, // événement du planning pointé "fait"
  routineDone: 5, // geste d'hygiène du planning (dormir, repas, boire) : quotidien, donc moitié moins
  activeDay: 5, // premier pointage « fait » d'une journée : la régularité nourrit le Mental
  habitCheck: 5, // jour d'habitude tenu
  sessionDone: 30, // séance assignée terminée
  match: 25, // match enregistré
  hygiene: 10, // journée notée (sommeil, hydratation, repas)
  bilan: 20, // bilan de la semaine envoyé
} as const;

/** Les gestes d'hygiène du planning : ils reviennent chaque jour, plusieurs fois. */
const ROUTINES: readonly EventType[] = ["dormir", "petit_dejeuner", "collation", "hydratation"];

/** Ce que rapporte une action du planning cochée. */
export const xpEvenement = (type: EventType): number =>
  ROUTINES.includes(type) ? XP_VALUES.routineDone : XP_VALUES.eventDone;

export interface XpState {
  xp: number;
  level: number;
  /** XP accumulés dans le niveau en cours */
  levelXp: number;
  /** XP nécessaires pour passer au niveau suivant */
  levelTarget: number;
}

/** Palier croissant : 100 XP pour le niveau 2, puis +50 par niveau. */
export function computeXp(counts: {
  /** actions du planning cochées : déjà en XP (cf. `xpEvenement`) */
  eventsXp: number;
  /** jours avec au moins une action cochée */
  activeDays: number;
  habitChecks: number;
  sessionsDone: number;
  matches: number;
  /** journées notées (hygiène de vie) */
  hygieneLogs?: number;
  /** bilans de la semaine envoyés */
  bilans?: number;
  /** quêtes, coffres et challenges (0057) : déjà en XP */
  bonus?: number;
}): XpState {
  return xpState(
    counts.eventsXp +
      counts.activeDays * XP_VALUES.activeDay +
      counts.habitChecks * XP_VALUES.habitCheck +
      counts.sessionsDone * XP_VALUES.sessionDone +
      counts.matches * XP_VALUES.match +
      (counts.hygieneLogs ?? 0) * XP_VALUES.hygiene +
      (counts.bilans ?? 0) * XP_VALUES.bilan +
      (counts.bonus ?? 0)
  );
}

/** Niveau et avancement pour un total d'XP donné (aussi côté client, en direct).
 *  `depart` et `pas` : le premier palier et ce que chaque niveau ajoute (les
 *  domaines ont les leurs, cf. jeu/niveaux.ts). */
export function xpState(xp: number, depart = 100, pas = 50): XpState {
  let level = 1;
  let remaining = xp;
  let target = depart;
  while (remaining >= target) {
    remaining -= target;
    level += 1;
    target += pas;
  }
  return { xp, level, levelXp: remaining, levelTarget: target };
}

/** Titres de niveau : paliers croissants, du Rookie à la Légende, chacun avec
 *  son écusson (/public/jeu). */
export const LEVEL_TITLES: { min: number; title: string; illu: string }[] = [
  { min: 25, title: "Légende", illu: "niveau-legende" },
  { min: 17, title: "MVP", illu: "niveau-mvp" },
  { min: 12, title: "All-Star", illu: "niveau-all-star" },
  { min: 8, title: "Capitaine", illu: "niveau-capitaine" },
  { min: 5, title: "Titulaire", illu: "niveau-titulaire" },
  { min: 3, title: "Espoir", illu: "niveau-espoir" },
  { min: 1, title: "Rookie", illu: "niveau-rookie" },
];

/** Écusson du niveau. */
export function levelIllu(level: number): string {
  return LEVEL_TITLES.find((t) => level >= t.min)?.illu ?? "niveau-rookie";
}

export function levelTitle(level: number): string {
  return LEVEL_TITLES.find((t) => level >= t.min)?.title ?? "Rookie";
}

/** Prochain palier de titre à atteindre, null si déjà Légende. */
export function nextLevelTitle(level: number): { level: number; title: string } | null {
  const next = [...LEVEL_TITLES].reverse().find((t) => t.min > level);
  return next ? { level: next.min, title: next.title } : null;
}

// ---------------------------------------------------------------------------
// Tableau d'honneur — records personnels en match, tous dérivés de match_stats.
// ---------------------------------------------------------------------------

export type RecordKey =
  | "points"
  | "shots"
  | "threes"
  | "twosInside"
  | "twosOutside"
  | "freeThrows";

export interface RecordEntry {
  value: number;
  date: string; // match_date du record
}

export type MatchRecords = Record<RecordKey, RecordEntry | null>;

export const RECORD_LABELS: Record<RecordKey, string> = {
  points: "Points",
  shots: "Tirs réussis",
  threes: "Tirs à 3 pts",
  twosInside: "2 pts intérieur",
  twosOutside: "2 pts extérieur",
  freeThrows: "Lancers francs",
};

export function computeMatchRecords(stats: MatchStat[]): MatchRecords {
  const best = (pick: (m: MatchStat) => number): RecordEntry | null => {
    let record: RecordEntry | null = null;
    for (const m of stats) {
      const value = pick(m);
      if (record === null || value > record.value) record = { value, date: m.match_date };
    }
    return record;
  };
  return {
    points: best((m) => m.points),
    shots: best((m) => m.shots_made),
    threes: best((m) => m.threes_made),
    twosInside: best((m) => m.twos_inside_made),
    twosOutside: best((m) => m.twos_outside_made),
    freeThrows: best((m) => m.free_throws_made),
  };
}

// ---------------------------------------------------------------------------
// Badges — dérivés eux aussi ; l'illustration d'un badge est
// `/jeu/badge-<clé>.webp`. La "découverte" (confetti) est gérée côté
// client via localStorage.
// ---------------------------------------------------------------------------

export type BadgeKey =
  | "premier-match"
  | "matchs-5"
  | "matchs-20"
  | "serie-7"
  | "serie-30"
  | "serie-100"
  | "record-battu"
  | "double-double"
  | "sniper"
  | "semaine-parfaite"
  | "semaines-5"
  | "seances-10"
  | "seances-50"
  | "pointages-100"
  | "niveau-10";

/** L'illustration d'un badge (/public/jeu). */
export const badgeIllu = (key: BadgeKey): string => `badge-${key}`;

export interface BadgeStatus {
  key: BadgeKey;
  label: string;
  description: string;
  earned: boolean;
  /** progression vers le badge (compteurs) ; null pour les badges tout-ou-rien */
  progress: { current: number; target: number } | null;
}

/** Plus longue suite de jours consécutifs dans un ensemble de dates. */
export function longestRun(dates: Iterable<string>): number {
  const set = new Set(dates);
  let best = 0;
  for (const date of set) {
    if (set.has(addDays(date, -1))) continue; // pas un début de série
    let len = 1;
    let cursor = addDays(date, 1);
    while (set.has(cursor)) {
      len++;
      cursor = addDays(cursor, 1);
    }
    if (len > best) best = len;
  }
  return best;
}

export interface BadgeInput {
  /** meilleure série de jours actifs : jours avec au moins un pointage « fait »
   *  au planning, ou runs des anciennes habitudes manuelles (historique) */
  bestHabitRun: number;
  matchCount: number;
  /** vrai si le record de points n'est pas le tout premier match */
  recordBeaten: boolean;
  /** nombre de semaines à 100 % du planning */
  perfectWeekCount: number;
  /** séances assignées terminées */
  sessionsDone: number;
  /** total de jours d'habitude cochés */
  habitChecks: number;
  /** événements du planning pointés « fait » */
  eventsDone: number;
  /** au moins un match à 20 points ou plus */
  hasBigGame: boolean;
  /** meilleur nombre de 3 pts réussis sur un match */
  bestThreesInMatch: number;
  level: number;
}

/** Badge à compteur : earned dès que current atteint target, progression visible. */
function counted(
  key: BadgeKey,
  label: string,
  description: string,
  current: number,
  target: number
): BadgeStatus {
  return {
    key,
    label,
    description,
    earned: current >= target,
    progress: { current: Math.min(current, target), target },
  };
}

export function computeBadges(input: BadgeInput): BadgeStatus[] {
  return [
    counted("premier-match", "Premier match", "Ton premier match enregistré dans l'app.", input.matchCount, 1),
    counted("matchs-5", "5 matchs", "5 matchs enregistrés : la saison est lancée.", input.matchCount, 5),
    counted("matchs-20", "20 matchs", "20 matchs au compteur — un vrai compétiteur.", input.matchCount, 20),
    counted("serie-7", "Série de 7", "7 jours actifs d'affilée.", input.bestHabitRun, 7),
    counted("serie-30", "Série de 30", "30 jours actifs d'affilée — régularité de pro.", input.bestHabitRun, 30),
    counted("serie-100", "Série de 100", "100 jours actifs d'affilée. Niveau NBA.", input.bestHabitRun, 100),
    {
      key: "record-battu",
      label: "Record battu",
      description: "Nouveau record de points en match.",
      earned: input.recordBeaten,
      progress: null,
    },
    {
      key: "double-double",
      label: "Gros match",
      description: "20 points ou plus sur un même match.",
      earned: input.hasBigGame,
      progress: null,
    },
    counted("sniper", "Sniper", "5 tirs à 3 pts réussis sur un match.", input.bestThreesInMatch, 5),
    counted(
      "semaine-parfaite",
      "Semaine parfaite",
      "100 % du planning réalisé sur une semaine.",
      input.perfectWeekCount,
      1
    ),
    counted(
      "semaines-5",
      "5 semaines parfaites",
      "5 semaines à 100 % — une machine.",
      input.perfectWeekCount,
      5
    ),
    counted("seances-10", "10 séances", "10 séances du coach terminées.", input.sessionsDone, 10),
    counted("seances-50", "50 séances", "50 séances terminées — le travail paie.", input.sessionsDone, 50),
    counted(
      "pointages-100",
      "100 pointages",
      "100 événements du planning validés.",
      input.eventsDone,
      100
    ),
    counted("niveau-10", "Niveau 10", "Atteins le niveau 10 en accumulant l'XP.", input.level, 10),
  ];
}
