// La série de jours, racontée par sept ballons. Un jour de repos (aucun
// pointage prévu) ne casse rien : la règle vit dans `activeDayStreak`.

export interface PalierSerie {
  /** nombre de jours à partir duquel ce ballon est acquis */
  min: number;
  key: string;
  nom: string;
  phrase: string;
}

export const PALIERS_SERIE: PalierSerie[] = [
  { min: 0, key: "ballon-0", nom: "Dégonflé", phrase: "Coche une action pour le regonfler." },
  { min: 1, key: "ballon-1", nom: "Regonflé", phrase: "C'est lancé. Reviens demain." },
  { min: 3, key: "ballon-3", nom: "Il rebondit", phrase: "Tu as pris le rythme." },
  { min: 7, key: "ballon-7", nom: "En feu", phrase: "Une semaine pleine sans lâcher." },
  { min: 14, key: "ballon-14", nom: "Flamme bleue", phrase: "Deux semaines. Ça devient une habitude." },
  { min: 30, key: "ballon-30", nom: "En or", phrase: "Un mois de suite. Très peu de joueurs y arrivent." },
  { min: 100, key: "ballon-100", nom: "Légendaire", phrase: "Cent jours. Tu es dans l'histoire de VPF." },
];

export function palierSerie(jours: number): PalierSerie {
  return [...PALIERS_SERIE].reverse().find((p) => jours >= p.min) ?? PALIERS_SERIE[0];
}

export function palierSuivant(jours: number): PalierSerie | null {
  return PALIERS_SERIE.find((p) => p.min > jours) ?? null;
}
