// Les six domaines du joueur : libellés, couleurs, illustrations, sous-domaines.
// Source unique — radar, quêtes, animations d'XP et fiches de séance la lisent.
// Fichier PUR (aucun accès serveur) : utilisable des deux côtés.

import type { EventType, SessionPole } from "@/lib/types";

export type AxeKey =
  | "physique"
  | "technique"
  | "mental"
  | "hygiene"
  | "prevention"
  | "scolaire";

export interface SousAxe {
  key: string;
  label: string;
  /** nom du fichier dans /public/jeu */
  illu: string;
  /** ce qui fait monter ce sous-domaine, dit simplement */
  aide: string;
}

export interface Axe {
  key: AxeKey;
  label: string;
  /** étiquette du radar (place comptée) */
  court: string;
  illu: string;
  /** couleur vive du domaine : remplissages, particules, barres */
  couleur: string;
  /** même teinte assez foncée pour du texte sur blanc (≥ 4,5:1) */
  encre: string;
  /** fond très clair du domaine */
  pale: string;
  phrase: string;
  sous: SousAxe[];
}

/** Ordre du radar, dans le sens des aiguilles en partant du haut. */
export const AXES: Axe[] = [
  {
    key: "technique",
    label: "Technique",
    court: "Technique",
    illu: "technique",
    couleur: "#F26A1B",
    encre: "#B8470A",
    pale: "#FEF0E7",
    phrase: "Tes séances basket, tes entraînements de club et tes matchs.",
    sous: [
      { key: "tir", label: "Tir", illu: "tir", aide: "Séances de tir et paniers marqués en match" },
      { key: "dribble", label: "Dribble", illu: "dribble", aide: "Séances de dribble et de drive" },
      { key: "finition", label: "Finition", illu: "finition", aide: "Lay-up, floater, paniers près du cercle" },
      { key: "passe", label: "Passe", illu: "passe", aide: "Séances de passe et lecture du jeu" },
      { key: "appuis", label: "Appuis", illu: "appuis", aide: "Travail de pieds, triple menace" },
    ],
  },
  {
    key: "physique",
    label: "Physique",
    court: "Physique",
    illu: "physique",
    couleur: "#E3202F",
    encre: "#B91522",
    pale: "#FDEBEC",
    phrase: "Ta prépa physique, au centre comme à la maison.",
    sous: [
      { key: "explosivite", label: "Explosivité", illu: "explosivite", aide: "Sauts, départs, séances explosives" },
      { key: "vitesse", label: "Vitesse", illu: "vitesse", aide: "Sprints et vitesse d'appuis" },
      { key: "force", label: "Force", illu: "force", aide: "Renforcement haut et bas du corps" },
      { key: "endurance", label: "Endurance", illu: "endurance", aide: "Séances longues et matchs joués" },
      { key: "gainage", label: "Gainage", illu: "gainage", aide: "Planches et travail du tronc" },
    ],
  },
  {
    key: "prevention",
    label: "Prévention",
    court: "Prévention",
    illu: "prevention",
    couleur: "#0E9F8E",
    encre: "#0A7468",
    pale: "#E5F6F4",
    phrase: "Tes routines et ta mobilité : ce qui te garde sur le terrain.",
    sous: [
      { key: "cheville", label: "Chevilles", illu: "cheville", aide: "Routines cheville et proprioception" },
      { key: "genou", label: "Genoux", illu: "genou", aide: "Routines genou" },
      { key: "dos", label: "Dos", illu: "dos", aide: "Santé du dos et des hanches" },
      { key: "epaule", label: "Épaules", illu: "epaule", aide: "Santé de l'épaule" },
      { key: "mobilite", label: "Mobilité", illu: "mobilite", aide: "Mobilité et étirements du planning" },
    ],
  },
  {
    key: "hygiene",
    label: "Hygiène de vie",
    court: "Hygiène",
    illu: "hygiene",
    couleur: "#3FA34D",
    encre: "#2A7536",
    pale: "#EBF6ED",
    phrase: "Ton sommeil, ce que tu bois, ce que tu manges.",
    sous: [
      { key: "sommeil", label: "Sommeil", illu: "sommeil", aide: "8 à 10 h par nuit, notées ou cochées" },
      { key: "hydratation", label: "Hydratation", illu: "hydratation", aide: "Boire tout au long de la journée" },
      { key: "nutrition", label: "Nutrition", illu: "nutrition", aide: "Féculents, protéines, fruits et légumes" },
      { key: "matin", label: "Petit-déj & collation", illu: "petit-dejeuner", aide: "Ne pas partir le ventre vide" },
    ],
  },
  {
    key: "scolaire",
    label: "Scolaire",
    court: "Scolaire",
    illu: "scolaire",
    couleur: "#165CE0",
    encre: "#1149B4",
    pale: "#E8EFFD",
    phrase: "Tes révisions pointées au planning.",
    sous: [
      { key: "assiduite", label: "Assiduité", illu: "devoirs", aide: "Révisions prévues, révisions faites" },
      { key: "volume", label: "Temps de travail", illu: "volume-scolaire", aide: "Les minutes passées à réviser" },
      { key: "rythme", label: "Rythme", illu: "planning", aide: "Réviser plusieurs jours par semaine" },
    ],
  },
  {
    key: "mental",
    label: "Mental",
    court: "Mental",
    illu: "mental",
    couleur: "#6B3FD4",
    encre: "#5430AC",
    pale: "#F0EBFC",
    phrase: "Ta régularité, ta rigueur et ce que tu tires de chaque semaine.",
    sous: [
      { key: "regularite", label: "Régularité", illu: "regularite", aide: "Les jours où tu fais au moins une action" },
      { key: "focus", label: "Focus", illu: "concentration", aide: "Les journées bouclées jusqu'au bout" },
      { key: "confiance", label: "Confiance", illu: "confiance", aide: "Les matchs joués et les challenges tentés" },
      { key: "recul", label: "Recul", illu: "bilan", aide: "Tes bilans de la semaine" },
    ],
  },
];

export const AXE: Record<AxeKey, Axe> = Object.fromEntries(
  AXES.map((a) => [a.key, a])
) as Record<AxeKey, Axe>;

/** Domaine principal d'une activité du planning (couleur de l'XP gagnée). */
export const AXE_EVENEMENT: Record<EventType, AxeKey> = {
  entrainement_club: "technique",
  match: "technique",
  training_basket: "technique",
  prep_physique: "physique",
  mobilite: "prevention",
  revision_scolaire: "scolaire",
  dormir: "hygiene",
  petit_dejeuner: "hygiene",
  collation: "hygiene",
  hydratation: "hygiene",
  autre: "mental",
};

/** Illustration d'une activité du planning. */
export const ILLU_EVENEMENT: Record<EventType, string> = {
  entrainement_club: "club",
  match: "match",
  training_basket: "technique",
  prep_physique: "physique",
  mobilite: "mobilite",
  revision_scolaire: "scolaire",
  dormir: "sommeil",
  petit_dejeuner: "petit-dejeuner",
  collation: "nutrition",
  hydratation: "hydratation",
  autre: "challenges",
};

export const AXE_POLE: Record<SessionPole, AxeKey> = {
  basket: "technique",
  physique: "physique",
  routine: "prevention",
};

/**
 * Les deux gestes qui font la différence à chaque poste : ils pèsent plus lourd
 * dans l'axe Technique et portent l'étiquette « ton poste » dans le sous-radar.
 */
const CLES_POSTE: Record<string, string[]> = {
  Meneur: ["dribble", "passe"],
  Arrière: ["tir", "dribble"],
  Ailier: ["tir", "finition"],
  "Ailier fort": ["finition", "appuis"],
  Pivot: ["finition", "appuis"],
};

export function clesPoste(position: string | null | undefined): string[] {
  return CLES_POSTE[position ?? ""] ?? [];
}

/** Sous-domaines d'un axe, ceux du poste en tête pour la technique. */
export function sousAxes(axe: AxeKey, position?: string | null): SousAxe[] {
  const { sous } = AXE[axe];
  if (axe !== "technique") return sous;
  const cles = clesPoste(position);
  return [...sous].sort((a, b) => Number(cles.includes(b.key)) - Number(cles.includes(a.key)));
}

/** Les icônes choisies par le joueur pour ses activités perso (`custom_icon`). */
export const ILLU_PERSO: Record<string, string> = {
  dumbbell: "force",
  footprints: "vitesse",
  bike: "endurance",
  "person-standing": "mobilite",
  activity: "endurance",
  zap: "xp",
  flame: "explosivite",
  target: "objectif",
  trophy: "trophee",
  timer: "sablier",
  droplets: "hydratation",
  "glass-water": "hydratation",
  apple: "nutrition",
  salad: "nutrition",
  moon: "sommeil",
  "bed-double": "sommeil",
  "alarm-clock": "sablier",
  "book-open": "volume-scolaire",
  brain: "mental",
  heart: "hygiene",
  "heart-pulse": "prevention",
  sun: "repos",
};

/** L'illustration d'une activité, perso comprise. */
export function illuEvenement(e: { event_type: EventType; custom_icon?: string | null }): string {
  if (e.event_type === "autre") return ILLU_PERSO[e.custom_icon ?? ""] ?? "challenges";
  return ILLU_EVENEMENT[e.event_type] ?? "challenges";
}
