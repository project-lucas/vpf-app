// Les challenges côté lecture : ce qu'un joueur a tenté, réussi, et où en sont
// ses records. Pur (aucun accès serveur).

import type { MatchStat } from "@/lib/types";
import type { ChallengeKind, MatchMetric } from "./catalogue-challenges";

export interface Challenge {
  id: string;
  month: string;
  kind: ChallengeKind;
  slug: string;
  title: string;
  description: string;
  unit: string;
  metric: MatchMetric | null;
  target: number;
  higher_is_better: boolean;
  max_value: number;
  xp: number;
  illustration: string;
  video_url: string;
}

export interface ChallengeResult {
  id: string;
  challenge_id: string;
  value: number;
  achieved_on: string;
}

/** XP d'un challenge tenté sans atteindre la cible : essayer compte déjà. */
export const XP_TENTATIVE = 30;

export interface EtatChallenge {
  challenge: Challenge;
  /** meilleur essai du joueur sur CE challenge (null = pas encore tenté) */
  meilleur: number | null;
  meilleurLe: string | null;
  essais: { value: number; date: string }[];
  reussi: boolean;
  /** XP déjà acquise */
  xp: number;
  /** meilleur score sur la même épreuve un mois précédent */
  ancien: number | null;
}

type MatchChiffres = Pick<
  MatchStat,
  "match_date" | "points" | "threes_made" | "twos_inside_made" | "twos_outside_made" | "free_throws_made"
>;

export function valeurMatch(m: MatchChiffres, metric: MatchMetric): number {
  switch (metric) {
    case "points":
      return m.points;
    case "threes":
      return m.threes_made;
    case "twos":
      return m.twos_inside_made + m.twos_outside_made;
    case "free_throws":
      return m.free_throws_made;
  }
}

const mieux = (a: number, b: number, haut: boolean) => (haut ? a > b : a < b);
export const atteint = (c: Pick<Challenge, "target" | "higher_is_better">, v: number) =>
  c.higher_is_better ? v >= c.target : v <= c.target;

/** Assemble challenges, essais et feuilles de match. Plus récents d'abord. */
export function etatChallenges(
  challenges: Challenge[],
  results: ChallengeResult[],
  matchs: MatchChiffres[]
): EtatChallenge[] {
  const tries = [...challenges].sort((a, b) => (a.month < b.month ? 1 : a.month > b.month ? -1 : 0));
  const etats = tries.map((challenge) => {
    const essais = challenge.metric
      ? matchs
          .filter((m) => m.match_date.slice(0, 7) === challenge.month.slice(0, 7))
          .map((m) => ({ value: valeurMatch(m, challenge.metric!), date: m.match_date }))
          .filter((e) => e.value > 0)
      : results
          .filter((r) => r.challenge_id === challenge.id)
          .map((r) => ({ value: Number(r.value), date: r.achieved_on }));
    essais.sort((a, b) => (a.date < b.date ? -1 : 1));
    const best = essais.reduce<{ value: number; date: string } | null>(
      (m, e) => (m === null || mieux(e.value, m.value, challenge.higher_is_better) ? e : m),
      null
    );
    const reussi = best !== null && atteint(challenge, best.value);
    return {
      challenge,
      essais,
      meilleur: best?.value ?? null,
      meilleurLe: best?.date ?? null,
      reussi,
      // un match joué n'est pas une « tentative » : il rapporte déjà son XP
      xp: reussi ? challenge.xp : best && !challenge.metric ? XP_TENTATIVE : 0,
      ancien: null as number | null,
    };
  });
  for (const e of etats) {
    const avant = etats.filter(
      (o) =>
        o.challenge.slug === e.challenge.slug &&
        o.challenge.month < e.challenge.month &&
        o.meilleur !== null
    );
    e.ancien = avant.reduce<number | null>(
      (m, o) => (m === null || mieux(o.meilleur!, m, e.challenge.higher_is_better) ? o.meilleur! : m),
      null
    );
  }
  return etats;
}

export interface RecordVpf {
  epreuve: string;
  valeur: number;
  prenom: string;
  initiale: string;
  le: string;
  moi: boolean;
}

/** Les épreuves de match du tableau des records, toujours affichées. */
export const EPREUVES_MATCH: { slug: string; label: string; unit: string; illu: string; metric: MatchMetric }[] = [
  { slug: "match-points", label: "Points dans un match", unit: "points", illu: "match", metric: "points" },
  { slug: "match-threes", label: "Paniers à 3 points", unit: "dans un match", illu: "defi-trois-points", metric: "threes" },
  { slug: "match-twos", label: "Paniers à 2 points", unit: "dans un match", illu: "defi-panier", metric: "twos" },
  { slug: "match-free-throws", label: "Lancers francs", unit: "dans un match", illu: "badge-sniper", metric: "free_throws" },
];

/** « 12 », « 12,5 » : une décimale seulement si elle existe. */
export function chiffre(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace(".", ",");
}

export interface LigneRecord {
  slug: string;
  label: string;
  unit: string;
  illu: string;
  vpf: RecordVpf | null;
  moi: { valeur: number; le: string } | null;
}

/**
 * Le tableau des records : les quatre épreuves de match, puis chaque épreuve
 * déjà proposée en challenge. À chaque ligne, la marque du centre et la mienne.
 */
export function tableauRecords(
  records: RecordVpf[],
  etats: EtatChallenge[],
  matchs: MatchChiffres[]
): { match: LigneRecord[]; epreuves: LigneRecord[] } {
  const vpf = new Map(records.map((r) => [r.epreuve, r]));
  const match = EPREUVES_MATCH.map((e) => {
    const best = matchs.reduce<LigneRecord["moi"]>((m, x) => {
      const valeur = valeurMatch(x, e.metric);
      // les feuilles arrivent de la plus récente à la plus ancienne : `>=`
      // garde la PREMIÈRE fois où la marque a été posée
      return valeur > 0 && (m === null || valeur >= m.valeur) ? { valeur, le: x.match_date } : m;
    }, null);
    return { slug: e.slug, label: e.label, unit: e.unit, illu: e.illu, vpf: vpf.get(e.slug) ?? null, moi: best };
  });
  const epreuves = new Map<string, LigneRecord>();
  // du plus récent au plus ancien : le libellé du dernier mois fait foi
  for (const { challenge: c, meilleur, meilleurLe } of etats) {
    if (c.metric) continue;
    const ligne = epreuves.get(c.slug) ?? {
      slug: c.slug,
      label: c.title,
      unit: c.unit,
      illu: c.illustration,
      vpf: vpf.get(c.slug) ?? null,
      moi: null,
    };
    if (meilleur !== null && meilleurLe && (!ligne.moi || mieux(meilleur, ligne.moi.valeur, c.higher_is_better))) {
      ligne.moi = { valeur: meilleur, le: meilleurLe };
    }
    epreuves.set(c.slug, ligne);
  }
  return { match, epreuves: [...epreuves.values()] };
}

/** Le chrono utile à une épreuve : compte à rebours, chronomètre, ou rien. */
export function chronoDe(c: Pick<Challenge, "slug" | "title" | "unit">): { rebours: number } | { libre: true } | null {
  if (/^seconde/i.test(c.unit)) return { libre: true };
  const t = /(\d+)\s*(s\b|sec|seconde|min)/i.exec(`${c.title} ${c.slug.replace(/-/g, " ")}`);
  if (!t) return null;
  const n = Number(t[1]);
  const secondes = /^min/i.test(t[2]) ? n * 60 : n;
  return secondes >= 10 && secondes <= 600 ? { rebours: secondes } : null;
}
