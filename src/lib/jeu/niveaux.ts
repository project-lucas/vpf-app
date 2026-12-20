// Les niveaux par domaine : chaque XP gagnée va dans UN des six domaines, et
// chaque domaine a son propre niveau, qui ne redescend jamais. La somme des six
// domaines est l'XP du joueur : rien n'est oublié, rien n'est compté deux fois.
// Dérivé des mêmes actes que l'XP, rien n'est stocké.
// Fichier PUR (aucun accès serveur).

import { addDays } from "@/lib/dates";
import { XP_VALUES, xpEvenement, xpState, type XpState } from "@/lib/gamification";
import type { EventType, SessionPole } from "@/lib/types";
import { AXE, AXE_EVENEMENT, AXE_POLE, AXES, clesPoste, type AxeKey } from "./axes";
import type { ChallengeKind } from "./catalogue-challenges";
import { sousDeSeance } from "./radar";

/** Un domaine monte plus vite que le niveau général : 50 XP pour le niveau 2,
 *  puis +25 par niveau (une à trois semaines de travail par niveau). */
const DEPART = 50;
const PAS = 25;
/** Un sous-domaine ne reçoit qu'une part de l'XP : ses paliers sont plus bas. */
const DEPART_SOUS = 20;
const PAS_SOUS = 10;

export const AXE_CHALLENGE: Record<ChallengeKind, AxeKey> = {
  physique: "physique",
  technique: "technique",
  match: "technique",
  libre: "mental",
};

export interface NiveauSous extends XpState {
  key: string;
  /** geste clé du poste */
  poste: boolean;
}
export interface NiveauAxe extends XpState {
  key: AxeKey;
  sous: NiveauSous[];
}
export type Niveaux = NiveauAxe[];

export interface ActesXp {
  position: string | null;
  evenements: {
    status: string;
    week_start: string;
    weekday: number;
    event_type: EventType;
    duration_minutes: number | null;
  }[];
  seances: { sessionId: string | null; pole: SessionPole; categories: string[] }[];
  matchs: { threes_made: number; twos_inside_made: number; twos_outside_made: number }[];
  journeesNotees: number;
  bilans: number;
  habitudes: number;
  /** jours avec au moins une action cochée */
  joursActifs: number;
  recompenses: { kind: "quetes" | "coffre"; xp: number }[];
  challenges: { xp: number; kind: ChallengeKind }[];
}

export function calculerNiveaux(a: ActesXp): Niveaux {
  const total = new Map<AxeKey, number>(AXES.map((x) => [x.key, 0]));
  const sous = new Map<string, number>();
  /** `parts` : qui se partage l'XP (poids) ; vide = tout le domaine. */
  const ajouter = (axe: AxeKey, xp: number, parts?: Record<string, number>) => {
    if (xp <= 0) return;
    total.set(axe, total.get(axe)! + xp);
    const vises = Object.entries(parts ?? {}).filter(([, p]) => p > 0);
    const liste = vises.length ? vises : AXE[axe].sous.map((s) => [s.key, 1] as [string, number]);
    const somme = liste.reduce((t, [, p]) => t + p, 0);
    for (const [cle, p] of liste) {
      const k = `${axe}.${cle}`;
      sous.set(k, (sous.get(k) ?? 0) + (xp * p) / somme);
    }
  };
  const egales = (cles: string[]) => Object.fromEntries(cles.map((c) => [c, 1]));

  const joursRevision = new Set<string>();
  for (const e of a.evenements) {
    if (e.status !== "done") continue;
    const axe = AXE_EVENEMENT[e.event_type] ?? "mental";
    let parts: Record<string, number> | undefined;
    switch (e.event_type) {
      case "mobilite":
        parts = { mobilite: 1 };
        break;
      case "dormir":
        parts = { sommeil: 1 };
        break;
      case "hydratation":
        parts = { hydratation: 1 };
        break;
      case "petit_dejeuner":
      case "collation":
        parts = { matin: 1 };
        break;
      case "revision_scolaire": {
        // le rythme ne monte qu'à la première révision du jour, le temps de
        // travail suit la durée
        const jour = addDays(e.week_start, e.weekday - 1);
        parts = {
          assiduite: 1,
          volume: Math.min(2, (e.duration_minutes || 45) / 45),
          rythme: joursRevision.has(jour) ? 0 : 1,
        };
        joursRevision.add(jour);
        break;
      }
      case "autre":
        parts = { focus: 1 };
        break;
    }
    ajouter(axe, xpEvenement(e.event_type), parts);
  }
  for (const s of a.seances) ajouter(AXE_POLE[s.pole], XP_VALUES.sessionDone, egales(sousDeSeance(s)));
  // la feuille dit d'où viennent les paniers
  for (const m of a.matchs)
    ajouter("technique", XP_VALUES.match, {
      tir: m.threes_made + m.twos_outside_made,
      finition: m.twos_inside_made,
    });
  ajouter("hygiene", a.journeesNotees * XP_VALUES.hygiene, egales(["sommeil", "hydratation", "nutrition"]));
  ajouter("mental", a.bilans * XP_VALUES.bilan, { recul: 1 });
  ajouter("mental", a.habitudes * XP_VALUES.habitCheck, { regularite: 1 });
  // la discipline nourrit le mental : chaque jour où l'on coche quelque chose
  ajouter("mental", a.joursActifs * XP_VALUES.activeDay, { regularite: 1 });
  for (const r of a.recompenses)
    ajouter("mental", r.xp, r.kind === "quetes" ? { focus: 1 } : { regularite: 1 });
  for (const c of a.challenges)
    ajouter(AXE_CHALLENGE[c.kind], c.xp, c.kind === "libre" ? { confiance: 1 } : undefined);

  const cles = clesPoste(a.position);
  return AXES.map((x) => ({
    key: x.key,
    ...xpState(total.get(x.key)!, DEPART, PAS),
    sous: x.sous.map((s) => ({
      key: s.key,
      poste: x.key === "technique" && cles.includes(s.key),
      ...xpState(Math.round(sous.get(`${x.key}.${s.key}`) ?? 0), DEPART_SOUS, PAS_SOUS),
    })),
  }));
}

/** Le domaine à travailler : le moins avancé. */
export const niveauFaible = (niveaux: Niveaux): NiveauAxe =>
  [...niveaux].sort((a, b) => a.xp - b.xp)[0];
