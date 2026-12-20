// Les trois quêtes du jour et le coffre de la semaine.
// Les quêtes se déduisent de ce qui est VRAIMENT possible aujourd'hui (planning,
// programme, offre) : jamais une quête impossible à finir. Rien n'est stocké à
// part la récompense, une fois récupérée (`player_rewards`, 0057).

export interface ContexteQuetes {
  date: string;
  isoWeekday: number;
  /** planning du jour */
  prevus: number;
  faits: number;
  revisionPrevue: boolean;
  revisionFaite: boolean;
  soinPrevu: boolean;
  soinFait: boolean;
  /** programme du jour */
  seancesPrevues: number;
  seancesFaites: number;
  /** offre formation : la note du soir existe */
  hygiene: boolean;
  hygieneNotee: boolean;
  /** un challenge du mois encore à réussir */
  challengeOuvert: boolean;
  challengeTente: boolean;
  bilanFait: boolean;
}

export interface Quete {
  key: string;
  titre: string;
  illu: string;
  fait: number;
  cible: number;
  /** où aller pour la faire */
  href: string;
}

export const XP_QUETES = 20;
/** jours de quêtes bouclées pour ouvrir le coffre */
export const CIBLE_COFFRE = 4;
/** ce que le coffre peut contenir, du plus courant au plus rare */
export const LOTS_COFFRE = [
  { xp: 50, poids: 6 },
  { xp: 75, poids: 3 },
  { xp: 120, poids: 1 },
] as const;

export const queteFinie = (q: Quete) => q.fait >= q.cible;

/** Petit tirage stable : le même jour donne les mêmes quêtes. */
function graine(texte: string): number {
  let h = 2166136261;
  for (let i = 0; i < texte.length; i++) h = Math.imul(h ^ texte.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function quetesDuJour(c: ContexteQuetes): Quete[] {
  const pool: (Quete & { rang: number })[] = [];
  const oui = (b: boolean) => (b ? 1 : 0);

  if (c.seancesPrevues > 0)
    pool.push({ key: "seance", titre: "Termine une séance de ton programme", illu: "programme", fait: Math.min(1, c.seancesFaites), cible: 1, href: "/seances", rang: 0 });
  if (c.prevus > 0)
    pool.push({ key: "boucler", titre: "Boucle ton planning du jour", illu: "planning", fait: c.faits, cible: c.prevus, href: "/planning", rang: 0 });
  if (c.hygiene)
    pool.push({ key: "hygiene", titre: "Note ta journée : sommeil et repas", illu: "hygiene", fait: oui(c.hygieneNotee), cible: 1, href: "/carte#ma-journee", rang: 1 });
  if (c.isoWeekday === 7)
    pool.push({ key: "bilan", titre: "Remplis ton bilan de la semaine", illu: "bilan", fait: oui(c.bilanFait), cible: 1, href: "/planning", rang: 1 });
  if (c.revisionPrevue)
    pool.push({ key: "revision", titre: "Fais ta révision", illu: "scolaire", fait: oui(c.revisionFaite), cible: 1, href: "/planning", rang: 2 });
  if (c.soinPrevu)
    pool.push({ key: "soin", titre: "Prends soin de ton corps : routine ou mobilité", illu: "prevention", fait: oui(c.soinFait), cible: 1, href: "/seances", rang: 2 });
  if (c.prevus >= 4)
    pool.push({ key: "trois", titre: "Coche 3 actions", illu: "xp", fait: Math.min(3, c.faits), cible: 3, href: "/planning", rang: 2 });
  if (c.challengeOuvert || c.challengeTente)
    pool.push({ key: "challenge", titre: "Tente un challenge du mois", illu: "challenges", fait: oui(c.challengeTente), cible: 1, href: "/planning#challenges", rang: 3 });

  // les piliers d'abord (rang), puis un tirage du jour pour varier
  return pool
    .sort((a, b) => a.rang - b.rang || graine(c.date + a.key) - graine(c.date + b.key))
    .slice(0, 3)
    .map(({ key, titre, illu, fait, cible, href }) => ({ key, titre, illu, fait, cible, href }));
}

export const quetesBouclees = (quetes: Quete[]) => quetes.length > 0 && quetes.every(queteFinie);

/** Contenu du coffre : tiré une fois par le serveur à l'ouverture. */
export function tirerCoffre(alea: number): number {
  const total = LOTS_COFFRE.reduce((t, l) => t + l.poids, 0);
  let seuil = alea * total;
  for (const lot of LOTS_COFFRE) {
    seuil -= lot.poids;
    if (seuil < 0) return lot.xp;
  }
  return LOTS_COFFRE[0].xp;
}
