/**
 * Le parcours d'intégration : les cinq premières étapes d'un joueur (semaines
 * A à E), où les habitudes s'ajoutent une à une. Ce fichier est la source
 * unique du parcours (qui fait quoi, quelle semaine) et de sa lecture ; il ne
 * touche pas à la base (cf. `integration-data.ts`) : le tableau de l'accueil
 * staff et la carte de l'accueil joueur l'importent tels quels.
 *
 * Règle : **il faut avoir tout validé pour passer à la semaine suivante.** Une
 * semaine validée ouvre la suivante le lundi d'après ; une semaine incomplète
 * reste la semaine en cours aussi longtemps qu'il le faut.
 *
 * Qui valide quoi :
 *  - seul (rien à cocher) : la visio (case « Visio départ » d'un admin), la
 *    feuille de match et le bilan de la semaine (dès que le joueur les remplit) ;
 *  - par le joueur, d'un geste sur son accueil : révision scolaire, routines
 *    basket, training, mobilité, prépa physique (`integration_validations`,
 *    0056) — une tâche du même type pointée « fait » dans son planning compte aussi ;
 *  - par le staff, à la main, n'importe quelle case (`integration_checks`, 0054),
 *    qui peut aussi donner à un joueur une habitude en avance sur le parcours.
 */

export type IntegrationItemKey =
  | "visio"
  | "revision"
  | "routine"
  | "training"
  | "mobilite"
  | "prepa"
  | "match"
  | "bilan";

export const INTEGRATION_ITEMS: Record<
  IntegrationItemKey,
  {
    short: string;
    label: string;
    need: number;
    /** comment la case se valide, pour le staff */
    auto: string;
    /** le joueur la valide lui-même sur son accueil */
    self: boolean;
    /** ce que lit le joueur */
    task: string;
    hint: string;
  }
> = {
  visio: {
    short: "Visio",
    label: "Visio initiale avec le référent",
    need: 1,
    auto: "case « Visio départ » cochée par un admin",
    self: false,
    task: "Visio de départ avec ton référent",
    hint: "Validée par ton référent après la visio",
  },
  revision: {
    short: "Révision",
    label: "2 sessions de révision scolaire (2 min)",
    need: 2,
    auto: "validée par le joueur sur son accueil (ou révision pointée « fait » dans son planning)",
    self: true,
    task: "Révision scolaire",
    hint: "2 sessions de 2 minutes dans la semaine",
  },
  routine: {
    short: "Routine",
    label: "2 routines basket (2 min) avant les entraînements",
    need: 2,
    auto: "validée par le joueur sur son accueil (ou séance du pôle Routine validée)",
    self: true,
    task: "Routine basket",
    hint: "2 routines de 2 minutes, avant tes entraînements",
  },
  training: {
    short: "Training",
    label: "Training basket individuel (10 min)",
    need: 1,
    auto: "validé par le joueur sur son accueil (ou training pointé « fait », ou séance technique validée)",
    self: true,
    task: "Training basket individuel",
    hint: "1 séance de 10 minutes",
  },
  mobilite: {
    short: "Mobilité",
    label: "Routine de mobilité (2 min)",
    need: 1,
    auto: "validée par le joueur sur son accueil (ou mobilité pointée « fait » dans son planning)",
    self: true,
    task: "Routine de mobilité",
    hint: "1 routine de 2 minutes",
  },
  prepa: {
    short: "Prépa",
    label: "Séance de préparation physique (10 min)",
    need: 1,
    auto: "validée par le joueur sur son accueil (ou prépa pointée « fait », ou séance physique validée)",
    self: true,
    task: "Préparation physique",
    hint: "1 séance de 10 minutes",
  },
  match: {
    short: "Match",
    label: "Feuille de match en fin de semaine",
    need: 1,
    auto: "se valide seule : feuille de match saisie (ou « pas de match » répondu, ou semaine sans championnat)",
    self: false,
    task: "Feuille de match",
    hint: "Se valide toute seule quand tu la remplis, le week-end",
  },
  bilan: {
    short: "Bilan",
    label: "Bilan de la semaine",
    need: 1,
    auto: "se valide seul : bilan de la semaine rendu",
    self: false,
    task: "Bilan de la semaine",
    hint: "Se valide tout seul quand tu le remplis, dimanche dès 18 h",
  },
};

export const INTEGRATION_LETTERS = ["A", "B", "C", "D", "E"] as const;

/** Ce que chaque semaine demande, dans l'ordre d'affichage. */
export const INTEGRATION_WEEKS: { title: string; items: IntegrationItemKey[] }[] = [
  { title: "Démarrage", items: ["visio", "revision", "match", "bilan"] },
  { title: "Routines basket", items: ["revision", "routine", "match", "bilan"] },
  { title: "Training individuel", items: ["revision", "routine", "training", "match", "bilan"] },
  { title: "Mobilité", items: ["revision", "routine", "training", "mobilite", "match", "bilan"] },
  { title: "Préparation physique", items: ["revision", "routine", "training", "mobilite", "prepa", "match", "bilan"] },
];

/** Les habitudes qu'on peut donner à un joueur en avance sur le parcours. */
export const INTEGRATION_EXTRAS: IntegrationItemKey[] = ["routine", "training", "mobilite", "prepa"];

export type IntegrationManual = "done" | "undone" | null;
/**
 * done = validée ; current = la semaine en cours (tant que tout n'est pas
 * validé) ; upcoming = la précédente est validée, celle-ci démarre lundi ;
 * locked = il faut d'abord valider les précédentes.
 */
export type IntegrationPhase = "done" | "current" | "upcoming" | "locked";

export interface IntegrationItem {
  key: IntegrationItemKey;
  need: number;
  /** ce qui a été compté pour cette étape */
  count: number;
  /** validations faites par le joueur lui-même sur son accueil (annulables) */
  taps: number;
  /** précision du calcul (« pas de match ce week-end ») */
  note: string | null;
  /** décision du staff, null = on suit le calcul */
  manual: IntegrationManual;
  /** habitude ajoutée à ce joueur, hors parcours */
  extra: boolean;
}

export interface IntegrationWeek {
  /** lundi où l'étape a commencé (ou commencera) ; null tant qu'elle est verrouillée */
  start: string | null;
  phase: IntegrationPhase;
  /** nombre de semaines passées sur cette étape, celle-ci comprise (1 = dans les temps) */
  weeksOn: number;
  items: IntegrationItem[];
}

export interface IntegrationRow {
  /** lundi de la semaine A ; null = joueur arrivé avant le parcours, pas encore lancé */
  start: string | null;
  /** le staff a fixé la date lui-même */
  startManual: boolean;
  weeks: IntegrationWeek[];
}

export function autoDone(item: IntegrationItem): boolean {
  return item.count >= item.need;
}

export function itemDone(item: IntegrationItem): boolean {
  return item.manual === "done" || (item.manual === null && autoDone(item));
}

export function weekDone(week: IntegrationWeek): boolean {
  return week.items.length > 0 && week.items.every(itemDone);
}

/** Où en est le joueur, en une ligne. */
export function integrationProgress(row: IntegrationRow): {
  done: number;
  total: number;
  weeksDone: number;
  /** index de l'étape en cours (ou qui démarre lundi), -1 avant le départ ou une fois tout validé */
  currentIndex: number;
  current: (typeof INTEGRATION_LETTERS)[number] | null;
  /** l'étape courante n'a pas encore commencé : elle démarre lundi */
  waiting: boolean;
  finished: boolean;
  /** semaines de retard sur l'étape en cours */
  late: number;
} {
  let done = 0;
  let total = 0;
  for (const w of row.weeks) {
    for (const it of w.items) {
      total += 1;
      if (itemDone(it)) done += 1;
    }
  }
  const idx = row.weeks.findIndex((w) => w.phase === "current" || w.phase === "upcoming");
  const cur = idx >= 0 ? row.weeks[idx] : null;
  return {
    done,
    total,
    weeksDone: row.weeks.filter((w) => w.phase === "done").length,
    currentIndex: idx,
    current: idx >= 0 ? INTEGRATION_LETTERS[idx] : null,
    waiting: cur?.phase === "upcoming",
    finished: row.weeks.length > 0 && row.weeks.every((w) => w.phase === "done"),
    late: cur?.phase === "current" ? Math.max(0, cur.weeksOn - 1) : 0,
  };
}
