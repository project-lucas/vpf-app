// Le radar du joueur : six axes de 0 à 99 qui mesurent le TRAVAIL FOURNI sur
// les six dernières semaines — pas le niveau réel. Lâcher un domaine le fait
// redescendre ; l'XP, elle, ne baisse jamais.
// Tout est recalculé depuis les pointages existants, rien n'est stocké.

import { addDays, daysBetween } from "@/lib/dates";
import { SESSION_PROFILES } from "@/lib/session-profiles";
import type { CompletionStatus, EventType, SessionPole } from "@/lib/types";
import { AXE, AXE_POLE, AXES, clesPoste, sousAxes, type AxeKey, type SousAxe } from "./axes";

/** Fenêtre de calcul : six semaines, les trois plus anciennes s'effacent. */
export const FENETRE_JOURS = 42;
const PLEIN_JOURS = 21;
/** équivalent en semaines pleines d'une fenêtre travaillée tous les jours */
const SEMAINES_UTILES = (PLEIN_JOURS + (FENETRE_JOURS - PLEIN_JOURS) / 2) / 7;

export interface ActeEvenement {
  status: CompletionStatus;
  week_start: string;
  weekday: number;
  event_type: EventType;
  duration_minutes: number | null;
}
export interface ActeSeance {
  /** jour (Paris) où la séance a été validée */
  date: string;
  sessionId: string | null;
  pole: SessionPole;
  categories: string[];
  duration_minutes: number;
}
export interface ActeMatch {
  match_date: string;
  minutes: number;
  threes_made: number;
  twos_inside_made: number;
  twos_outside_made: number;
}
export interface ActeHygiene {
  log_date: string;
  sleep_hours: number;
  hydration: number;
  carbs: number;
  proteins: number;
  vitamins: number;
}
export interface DonneesRadar {
  position: string | null;
  evenements: ActeEvenement[];
  seances: ActeSeance[];
  matchs: ActeMatch[];
  hygiene: ActeHygiene[];
  /** lundis des bilans remplis */
  bilans: string[];
  /** jours où un challenge du mois a été tenté */
  challenges: string[];
}

export interface SousScore {
  key: string;
  score: number;
  /** geste clé du poste */
  poste: boolean;
}
export interface AxeScore {
  key: AxeKey;
  score: number;
  /** écart avec la même mesure il y a sept jours */
  tendance: number;
  sous: SousScore[];
}
export interface Radar {
  /** note globale façon carte de joueur, 40 à 99 */
  note: number;
  tendance: number;
  axes: AxeScore[];
}

/** Unités de travail visées PAR SEMAINE : les atteindre mène à 99. */
const CIBLE_AXE: Record<AxeKey, number> = {
  technique: 5.5,
  physique: 4,
  prevention: 2.5,
  hygiene: 7,
  scolaire: 4,
  mental: 6,
};
/** Part de la cible de l'axe qu'un sous-domaine doit atteindre à lui seul. */
const PART_SOUS: Record<AxeKey, number> = {
  technique: 0.34,
  physique: 0.36,
  prevention: 0.4,
  hygiene: 1,
  scolaire: 1,
  mental: 1,
};
/** Poids de chaque axe dans la note globale. */
const POIDS_NOTE: Record<AxeKey, number> = {
  technique: 0.25,
  physique: 0.23,
  mental: 0.16,
  hygiene: 0.14,
  prevention: 0.12,
  scolaire: 0.1,
};

const TAGS_TECHNIQUE: Record<string, string[]> = {
  tir: ["tir"],
  tir_exterieur: ["tir"],
  tir_mi_distance: ["tir"],
  tir_apres_dribble: ["tir", "dribble"],
  catch_and_shoot: ["tir"],
  dribble: ["dribble"],
  drive: ["dribble", "finition"],
  lay_up: ["finition"],
  floater: ["finition"],
  finition: ["finition"],
  passe: ["passe"],
  lecture_jeu: ["passe"],
  triple_menace: ["appuis"],
  appuis: ["appuis"],
};
const TAGS_PHYSIQUE: Record<string, string[]> = {
  explosivite: ["explosivite"],
  vitesse: ["vitesse"],
  appuis: ["vitesse"],
  renforcement_bas: ["force"],
  renforcement_haut: ["force"],
  endurance: ["endurance"],
  gainage: ["gainage"],
};
const TAGS_PREVENTION: Record<string, string[]> = {
  cheville: ["cheville"],
  genou: ["genou"],
  dos: ["dos"],
  hanche: ["dos"],
  epaule: ["epaule"],
  mobilite: ["mobilite"],
  proprioception: ["cheville"],
  corps_complet: ["mobilite"],
};
/** Repli quand une séance n'a pas de profil vidéo : ses catégories. */
const CATEGORIES_PHYSIQUE: Record<string, string> = {
  Explosivité: "explosivite",
  Endurance: "endurance",
  "Renforcement musculaire": "force",
};

const cibles = (tags: string[], table: Record<string, string[]>) => [
  ...new Set(tags.flatMap((t) => table[t] ?? [])),
];

/** 45 min = une unité ; on borne pour qu'une durée fantaisiste ne pèse pas tout. */
const duree = (minutes: number | null | undefined) =>
  Math.min(2, Math.max(0.5, (minutes || 45) / 45));

/** Courbe concave : les premières séances se voient tout de suite. */
function courbe(ratio: number): number {
  const r = Math.min(1, Math.max(0, ratio));
  const k = 1.5;
  return Math.round((99 * (1 - Math.exp(-k * r))) / (1 - Math.exp(-k)));
}

type Compteur = { total: number; sous: Map<string, number> };

function mesurer(d: DonneesRadar, jour: string): Map<AxeKey, AxeScore> {
  const compte = new Map<AxeKey, Compteur>(
    AXES.map((a) => [a.key, { total: 0, sous: new Map(a.sous.map((s) => [s.key, 0])) }])
  );
  /** 1 sur les trois dernières semaines, puis décroissance jusqu'à six. */
  const poids = (date: string) => {
    const age = daysBetween(date, jour);
    if (age < 0 || age >= FENETRE_JOURS) return 0;
    return age <= PLEIN_JOURS ? 1 : 1 - (age - PLEIN_JOURS) / (FENETRE_JOURS - PLEIN_JOURS);
  };
  const ajouter = (axe: AxeKey, date: string, unites: number, sous?: string[], partSous = 1) => {
    const p = poids(date);
    if (p === 0 || unites <= 0) return;
    const c = compte.get(axe)!;
    c.total += unites * p;
    // sans détail (« prépa physique » du planning) : tout le domaine en profite
    const vises = sous?.length ? sous : [...c.sous.keys()];
    const part = (sous?.length ? 1 / Math.sqrt(vises.length) : 1 / vises.length) * partSous;
    for (const s of vises) c.sous.set(s, (c.sous.get(s) ?? 0) + unites * p * part);
  };

  // ── Séances de la bibliothèque : le profil vidéo dit ce qu'elles travaillent
  for (const s of d.seances) {
    const tags = (s.sessionId && SESSION_PROFILES[s.sessionId]?.tags) || [];
    const u = 1.2 * duree(s.duration_minutes);
    if (s.pole === "basket") {
      ajouter("technique", s.date, u, cibles(tags, TAGS_TECHNIQUE));
    } else if (s.pole === "physique") {
      const vises = tags.length
        ? cibles(tags, TAGS_PHYSIQUE)
        : s.categories.map((c) => CATEGORIES_PHYSIQUE[c]).filter(Boolean);
      ajouter("physique", s.date, u, vises);
      const soin = cibles(tags, TAGS_PREVENTION);
      if (soin.length) ajouter("prevention", s.date, 0.35, soin);
    } else {
      ajouter("prevention", s.date, u, cibles(tags, TAGS_PREVENTION));
    }
  }

  // ── Pointages du planning
  const jours = new Map<string, { faits: number; total: number }>();
  const matchsPointes = new Set<string>();
  const revisions = { prevues: 0, faites: 0 };
  const joursHygiene = new Map<string, Record<string, number>>();
  const noterHygiene = (date: string, cle: string, valeur: number) => {
    const j = joursHygiene.get(date) ?? {};
    j[cle] = Math.max(j[cle] ?? 0, valeur);
    joursHygiene.set(date, j);
  };
  const joursRevision = new Set<string>();

  for (const e of d.evenements) {
    const date = addDays(e.week_start, e.weekday - 1);
    const p = poids(date);
    if (p === 0) continue;
    const bilan = jours.get(date) ?? { faits: 0, total: 0 };
    bilan.total++;
    const fait = e.status === "done";
    if (fait) bilan.faits++;
    jours.set(date, bilan);
    if (e.event_type === "revision_scolaire") {
      revisions.prevues += p;
      if (fait) revisions.faites += p;
    }
    if (!fait) continue;
    const u = duree(e.duration_minutes);
    switch (e.event_type) {
      case "training_basket":
        ajouter("technique", date, u);
        break;
      case "entrainement_club":
        ajouter("technique", date, 0.7 * u);
        ajouter("physique", date, 0.3 * u, ["endurance", "vitesse"]);
        break;
      case "match":
        matchsPointes.add(date);
        break;
      case "prep_physique":
        ajouter("physique", date, u);
        break;
      case "mobilite":
        ajouter("prevention", date, u, ["mobilite"]);
        break;
      case "revision_scolaire":
        ajouter("scolaire", date, u, ["volume"]);
        joursRevision.add(date);
        break;
      case "dormir":
        noterHygiene(date, "sommeil", 0.85);
        break;
      case "hydratation":
        noterHygiene(date, "hydratation", 0.85);
        break;
      case "petit_dejeuner":
      case "collation":
        noterHygiene(date, "matin", 1);
        noterHygiene(date, "nutrition", 0.5);
        break;
      default:
        break;
    }
  }
  for (const date of joursRevision) {
    const c = compte.get("scolaire")!;
    c.sous.set("rythme", (c.sous.get("rythme") ?? 0) + poids(date));
  }

  // ── Matchs : la feuille dit aussi d'où viennent les paniers
  const joursMatch = new Set([...matchsPointes, ...d.matchs.map((m) => m.match_date)]);
  for (const date of joursMatch) {
    ajouter("technique", date, 0.5);
    ajouter("physique", date, 0.5, ["endurance", "explosivite"]);
    ajouter("mental", date, 1, ["confiance"]);
  }
  for (const m of d.matchs) {
    const loin = m.threes_made + m.twos_outside_made;
    if (loin > 0) ajouter("technique", m.match_date, Math.min(0.6, loin * 0.12), ["tir"]);
    if (m.twos_inside_made > 0)
      ajouter("technique", m.match_date, Math.min(0.6, m.twos_inside_made * 0.12), ["finition"]);
  }

  // ── Hygiène de vie : une note par jour et par sous-domaine, la meilleure source gagne
  for (const h of d.hygiene) {
    const sommeil = Number(h.sleep_hours);
    const ecart = sommeil < 8 ? 8 - sommeil : Math.max(0, sommeil - 10);
    noterHygiene(h.log_date, "sommeil", Math.max(0.15, 1 - ecart * 0.28));
    noterHygiene(h.log_date, "hydratation", h.hydration / 5);
    noterHygiene(h.log_date, "nutrition", (h.carbs + h.proteins + h.vitamins) / 15);
  }
  for (const [date, notes] of joursHygiene) {
    const c = compte.get("hygiene")!;
    const p = poids(date);
    for (const [cle, v] of Object.entries(notes)) c.sous.set(cle, (c.sous.get(cle) ?? 0) + v * p);
    // la journée vaut la moyenne des trois piliers (le petit-déj compte en bonus)
    const trois = ["sommeil", "hydratation", "nutrition"].reduce((t, k) => t + (notes[k] ?? 0), 0) / 3;
    c.total += Math.min(1, trois + (notes.matin ? 0.2 : 0)) * p;
  }

  // ── Mental : présence, journées bouclées, recul, envie d'y aller
  for (const [date, j] of jours) {
    if (j.faits > 0) ajouter("mental", date, 0.4, ["regularite"], 2.5);
    if (j.faits > 0 && j.faits === j.total) ajouter("mental", date, 0.4, ["focus"], 2.5);
  }
  for (const lundi of d.bilans) ajouter("mental", addDays(lundi, 6) > jour ? jour : addDays(lundi, 6), 1, ["recul"]);
  for (const date of d.challenges) ajouter("mental", date, 0.6, ["confiance"]);

  // ── Mise à l'échelle
  /** cibles propres des sous-domaines qui ne suivent pas la règle générale (par semaine) */
  const CIBLE_SOUS: Partial<Record<string, number>> = {
    regularite: 5,
    focus: 4,
    confiance: 1,
    recul: 1,
    volume: 3,
    rythme: 3,
    matin: 5,
  };
  const cles = clesPoste(d.position);
  const res = new Map<AxeKey, AxeScore>();
  for (const axe of AXES) {
    const c = compte.get(axe.key)!;
    const cible = CIBLE_AXE[axe.key];
    const general = courbe(c.total / (cible * SEMAINES_UTILES));
    const sous = sousAxes(axe.key, d.position).map((s) => {
      const poste = axe.key === "technique" && cles.includes(s.key);
      let score: number;
      if (s.key === "assiduite") {
        // un taux, pondéré par la quantité : 1 révision sur 1 ne vaut pas 99
        const taux = revisions.prevues > 0 ? revisions.faites / revisions.prevues : 0;
        score = Math.round(99 * taux * Math.min(1, revisions.prevues / (2 * SEMAINES_UTILES)));
      } else {
        const parSemaine = CIBLE_SOUS[s.key] ?? cible * PART_SOUS[axe.key];
        score = courbe((c.sous.get(s.key) ?? 0) / (parSemaine * SEMAINES_UTILES));
      }
      return { key: s.key, score, poste };
    });
    // l'axe = le volume d'ensemble, nuancé par l'équilibre des sous-domaines
    // (les gestes clés du poste y pèsent plus lourd)
    const poidsSous = sous.map((s) => (s.poste ? 1.8 : 1));
    const equilibre =
      sous.reduce((t, s, i) => t + s.score * poidsSous[i], 0) / poidsSous.reduce((a, b) => a + b, 0);
    res.set(axe.key, {
      key: axe.key,
      score: Math.min(99, Math.round(general * 0.65 + equilibre * 0.35)),
      tendance: 0,
      sous,
    });
  }
  return res;
}

const noteGlobale = (axes: Map<AxeKey, AxeScore>) =>
  Math.round(
    40 + (59 * AXES.reduce((t, a) => t + axes.get(a.key)!.score * POIDS_NOTE[a.key], 0)) / 99
  );

export function calculerRadar(d: DonneesRadar, aujourdhui: string): Radar {
  const maintenant = mesurer(d, aujourdhui);
  // la tendance compare avec ce que le radar disait il y a une semaine
  const avant = mesurer(d, addDays(aujourdhui, -7));
  const note = noteGlobale(maintenant);
  return {
    note,
    tendance: note - noteGlobale(avant),
    axes: AXES.map((a) => {
      const score = maintenant.get(a.key)!;
      return { ...score, tendance: score.score - avant.get(a.key)!.score };
    }),
  };
}

/** L'axe à travailler : le plus bas, à égalité celui qui pèse le plus. */
export function axeFaible(radar: Radar): AxeScore {
  return [...radar.axes].sort(
    (a, b) => a.score - b.score || POIDS_NOTE[b.key] - POIDS_NOTE[a.key]
  )[0];
}
/** L'axe fort : celui qu'on met en avant sur la carte. */
export function axeFort(radar: Radar): AxeScore {
  return [...radar.axes].sort((a, b) => b.score - a.score)[0];
}

/**
 * Ce que travaille une séance : son axe et ses sous-domaines (lus dans le
 * profil de la vidéo, sinon l'axe du pôle). Sert aux illustrations de l'onglet
 * Programme et au récapitulatif de fin de séance.
 */
export function cibleSeance(
  sessionId: string,
  pole: SessionPole
): { axe: AxeKey; sous: SousAxe[]; illu: string } {
  const axe = AXE_POLE[pole];
  const tags = SESSION_PROFILES[sessionId]?.tags ?? [];
  const table =
    axe === "technique" ? TAGS_TECHNIQUE : axe === "physique" ? TAGS_PHYSIQUE : TAGS_PREVENTION;
  const vises = cibles(tags, table);
  const sous = vises
    .map((k) => AXE[axe].sous.find((x) => x.key === k))
    .filter((x): x is SousAxe => Boolean(x))
    .slice(0, 3);
  return { axe, sous, illu: sous[0]?.illu ?? AXE[axe].illu };
}
