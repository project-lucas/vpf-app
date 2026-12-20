// Le catalogue des challenges du mois : quatre par mois, un de chaque sorte.
// Le mois choisit tout seul dans ces listes (rotation), le staff peut ensuite
// tout modifier dans « Challenges ». Les épreuves reviennent d'une rotation à
// l'autre avec le même `slug` : c'est ce qui permet de battre son ancien score.

export const CHALLENGE_KINDS = ["physique", "technique", "match", "libre"] as const;
export type ChallengeKind = (typeof CHALLENGE_KINDS)[number];

export type MatchMetric = "points" | "threes" | "twos" | "free_throws";

export interface ModeleChallenge {
  slug: string;
  title: string;
  description: string;
  unit: string;
  metric?: MatchMetric;
  target: number;
  max_value: number;
  higher_is_better?: boolean;
  xp: number;
  illustration: string;
}

export const KIND_LABELS: Record<ChallengeKind, string> = {
  physique: "Physique",
  technique: "Technique",
  match: "En match",
  libre: "Hors terrain",
};

export const CATALOGUE: Record<ChallengeKind, ModeleChallenge[]> = {
  physique: [
    { slug: "pompes-1min", title: "Pompes en 1 minute", description: "Poitrine au ras du sol, bras tendus en haut. Une minute au chrono, seules les pompes complètes comptent.", unit: "pompes", target: 30, max_value: 120, xp: 150, illustration: "defi-pompes" },
    { slug: "gainage-max", title: "Planche la plus longue", description: "Sur les avant-bras, dos plat, bassin verrouillé. Le chrono s'arrête quand tu poses un genou.", unit: "secondes", target: 120, max_value: 1800, xp: 150, illustration: "defi-gainage" },
    { slug: "corde-1min", title: "Corde à sauter en 1 minute", description: "Pieds joints, tours simples. Si tu t'arrêtes, tu repars : on compte le total sur la minute.", unit: "sauts", target: 120, max_value: 320, xp: 150, illustration: "defi-corde" },
    { slug: "squats-1min", title: "Squats en 1 minute", description: "Cuisses à l'horizontale en bas, hanches ouvertes en haut. Talons au sol du début à la fin.", unit: "squats", target: 45, max_value: 120, xp: 150, illustration: "force" },
    { slug: "burpees-2min", title: "Burpees en 2 minutes", description: "Poitrine au sol, puis saut bras tendus au-dessus de la tête. Garde un rythme que tu peux tenir.", unit: "burpees", target: 30, max_value: 90, xp: 150, illustration: "explosivite" },
  ],
  technique: [
    { slug: "lancers-francs-20", title: "Lancers francs sur 20", description: "Vingt lancers, même routine à chaque fois. Note le nombre de paniers marqués.", unit: "sur 20", target: 14, max_value: 20, xp: 150, illustration: "tir" },
    { slug: "trois-points-5-spots", title: "3 points, 5 spots", description: "Cinq tirs à chaque spot : les deux corners, les deux ailes, l'axe. Vingt-cinq tirs en tout.", unit: "sur 25", target: 12, max_value: 25, xp: 150, illustration: "defi-trois-points" },
    { slug: "mikan-1min", title: "Mikan drill en 1 minute", description: "Main droite, main gauche, sans laisser tomber le ballon. Compte les paniers en une minute.", unit: "paniers", target: 25, max_value: 70, xp: 150, illustration: "finition" },
    { slug: "tirs-mi-distance-1min", title: "Mi-distance en 1 minute", description: "Deux spots à 4 mètres, tu récupères ton rebond et tu changes de côté à chaque tir.", unit: "paniers", target: 10, max_value: 35, xp: 150, illustration: "defi-tir-saute" },
    { slug: "croises-30s", title: "Croisés en 30 secondes", description: "Dribble croisé devant toi, sous les genoux, regard devant. Compte chaque passage d'une main à l'autre.", unit: "croisés", target: 50, max_value: 140, xp: 150, illustration: "dribble" },
  ],
  match: [
    { slug: "match-threes", title: "Marque 3 paniers à 3 points dans un match", description: "Sur un seul match du mois. Remplis ta feuille de match, le challenge se valide tout seul.", unit: "à 3 points", metric: "threes", target: 3, max_value: 30, xp: 200, illustration: "defi-trois-points" },
    { slug: "match-twos", title: "Marque 5 paniers à 2 points dans un match", description: "Près du cercle ou à mi-distance, tous les 2 points comptent. Validé par ta feuille de match.", unit: "à 2 points", metric: "twos", target: 5, max_value: 40, xp: 200, illustration: "defi-panier" },
    { slug: "match-points", title: "Mets 15 points dans un match", description: "Un seul match suffit. Validé par ta feuille de match.", unit: "points", metric: "points", target: 15, max_value: 120, xp: 200, illustration: "match" },
    { slug: "match-free-throws", title: "Marque 5 lancers francs dans un match", description: "Va au contact, provoque les fautes, mets-les dedans. Validé par ta feuille de match.", unit: "lancers", metric: "free_throws", target: 5, max_value: 40, xp: 200, illustration: "badge-sniper" },
  ],
  libre: [
    { slug: "nuits-8h", title: "15 nuits de 8 heures", description: "Compte tes nuits de 8 heures ou plus depuis le début du mois et mets ton total à jour.", unit: "nuits", target: 15, max_value: 31, xp: 150, illustration: "sommeil" },
    { slug: "jours-sans-soda", title: "20 jours sans soda", description: "De l'eau à la place, tous les jours que tu peux. Mets ton total à jour quand tu veux.", unit: "jours", target: 20, max_value: 31, xp: 150, illustration: "hydratation" },
    { slug: "etirements-jours", title: "12 jours d'étirements", description: "Dix minutes suffisent, le soir ou après l'entraînement. Mets ton total à jour au fil du mois.", unit: "jours", target: 12, max_value: 31, xp: 150, illustration: "mobilite" },
    { slug: "pages-lues", title: "Lis 100 pages", description: "Un livre, une biographie de joueur, ce que tu veux : pas un écran. Additionne tes pages.", unit: "pages", target: 100, max_value: 3000, xp: 150, illustration: "volume-scolaire" },
    { slug: "match-analyse", title: "Regarde 2 matchs avec un carnet", description: "Suis un joueur de ton poste pendant tout le match et note trois choses qu'il fait mieux que toi.", unit: "matchs", target: 2, max_value: 31, xp: 150, illustration: "concentration" },
  ],
};

/** Les quatre challenges par défaut d'un mois (« 2026-12-01 »). */
export function challengesParDefaut(month: string) {
  const [y, m] = month.split("-").map(Number);
  const rang = y * 12 + (m - 1);
  return CHALLENGE_KINDS.map((kind) => {
    const liste = CATALOGUE[kind];
    const c = liste[rang % liste.length];
    return {
      month,
      kind,
      slug: c.slug,
      title: c.title,
      description: c.description,
      unit: c.unit,
      metric: c.metric ?? null,
      target: c.target,
      max_value: c.max_value,
      higher_is_better: c.higher_is_better ?? true,
      xp: c.xp,
      illustration: c.illustration,
    };
  });
}

/** Illustrations proposées au staff pour un challenge. */
export const ILLUS_CHALLENGE = [
  "defi-pompes", "defi-gainage", "defi-corde", "force", "explosivite", "endurance", "vitesse",
  "tir", "defi-trois-points", "defi-tir-saute", "defi-panier", "finition", "dribble", "passe",
  "match", "badge-sniper", "sommeil", "hydratation", "nutrition", "mobilite", "volume-scolaire",
  "concentration", "challenges",
] as const;
