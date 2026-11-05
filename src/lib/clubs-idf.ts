/**
 * Référentiel des clubs de basket d'Île-de-France (FFBB, ligue IDF :
 * départements 75, 77, 78, 91, 92, 93, 94, 95). Sert à la saisie de l'équipe
 * adverse sur la feuille de match : suggestions pendant la frappe, et nom
 * ramené à l'écriture officielle quand il est reconnu.
 *
 * Source : l'annuaire officiel de la FFBB. Une équipe absente de la liste
 * (hors région, club non affilié) reste saisissable en texte libre.
 */

export interface Club {
  /** nom officiel du club, tel qu'écrit par la FFBB */
  name: string;
  city: string;
  /** numéro du département */
  dept: "75" | "77" | "78" | "91" | "92" | "93" | "94" | "95";
}

/** À compléter depuis l'annuaire FFBB (voir l'en-tête). */
export const IDF_CLUBS: readonly Club[] = [];

export const OPPONENT_MIN_LENGTH = 2;
export const OPPONENT_MAX_LENGTH = 80;
const MAX_SUGGESTIONS = 8;

/** « Saint-Maur » → « saint maur » : sans accents, ponctuation ni casse. */
export function normalizeClubText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Espaces resserrés, longueur bornée : ce qui sera enregistré. */
export function cleanOpponent(value: string): string {
  return value.replace(/\s+/g, " ").trim().slice(0, OPPONENT_MAX_LENGTH);
}

/**
 * Nom officiel si la saisie désigne un club connu (même nom aux accents et
 * à la casse près), sinon la saisie nettoyée.
 */
export function canonicalOpponent(value: string, clubs: readonly Club[] = IDF_CLUBS): string {
  const cleaned = cleanOpponent(value);
  const key = normalizeClubText(cleaned);
  const known = clubs.find((c) => normalizeClubText(c.name) === key);
  return known ? known.name : cleaned;
}

/**
 * Suggestions pour une saisie : chaque mot tapé doit se retrouver dans le
 * nom ou la ville. Les noms qui COMMENCENT par la saisie passent devant.
 * Les adversaires déjà rencontrés (`recent`) sont proposés en premier.
 */
export function suggestClubs(
  query: string,
  recent: readonly string[] = [],
  clubs: readonly Club[] = IDF_CLUBS
): { name: string; detail: string | null }[] {
  const q = normalizeClubText(query);
  const words = q.split(" ").filter(Boolean);
  const matches = (text: string) => words.every((w) => text.includes(w));

  const seen = new Set<string>();
  const out: { name: string; detail: string | null; rank: number }[] = [];
  const push = (name: string, detail: string | null, rank: number) => {
    const key = normalizeClubText(name);
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ name, detail, rank });
  };

  for (const name of recent) {
    const n = normalizeClubText(name);
    if (words.length === 0 || matches(n)) push(name, "Déjà affronté", 0);
  }
  if (words.length > 0) {
    for (const c of clubs) {
      const n = normalizeClubText(c.name);
      if (!matches(`${n} ${normalizeClubText(c.city)}`)) continue;
      push(c.name, `${c.city} · ${c.dept}`, n.startsWith(q) ? 1 : 2);
    }
  }

  return out
    .sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name, "fr"))
    .slice(0, MAX_SUGGESTIONS)
    .map(({ name, detail }) => ({ name, detail }));
}
