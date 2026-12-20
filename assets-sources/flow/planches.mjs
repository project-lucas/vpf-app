/** Contenu de chaque planche, dans l'ordre de lecture (null = case ignorée). */
export const PLANCHES = {
  p1: { noms: ["physique", "technique", "mental", "hygiene", "prevention", "scolaire", "xp", "trophee", "coffre-ferme"] },
  // « carte » refaite dans p13
  p2: { noms: ["programme", "planning", null, "stats", "messages", "annonces", "record", "coffre-ouvert", "challenges"] },
  p3: { noms: ["explosivite", "vitesse", "force", "endurance", "tir", "dribble", "passe", "finition", "appuis"] },
  p4: { noms: ["confiance", "concentration", "regularite", "sommeil", "nutrition", "hydratation", "petit-dejeuner", "volume-scolaire", "devoirs"] },
  p5: { noms: ["cheville", "genou", "dos", "epaule", null, "gainage", "match", "club", "regles"] },
  // p5 contient un « mobilité » qui court : le bon (étirement assis) vient de p12
  // emblèmes de niveau, du Rookie à la Légende
  p6: { noms: ["niveau-rookie", "niveau-espoir", null, "niveau-capitaine", "niveau-all-star", "niveau-mvp", "niveau-legende", "cadenas", "medaille"] },
  // les ballons de la série (ballon-0 refait dans p11)
  p7: { noms: [null, "ballon-1", "ballon-3", "ballon-7", "ballon-14", "ballon-30", "ballon-100", "bouclier-serie", "repos"] },
  p8: { noms: ["badge-premier-match", "badge-matchs-5", "badge-matchs-20", "badge-serie-30", "badge-record-battu", "badge-double-double", "badge-sniper", "badge-semaine-parfaite", "badge-seances-50"] },
  p9: { noms: ["badge-serie-7", "badge-checks-100", "badge-pointages-100", "badge-niveau-10", "badge-seances-10", "badge-serie-100", null, null, "reglages"] },
  p10: { noms: ["defi-pompes", "defi-gainage", "defi-corde", "defi-tir-saute", "defi-panier", "defi-trois-points", "podium", "parchemin", "messages-club"] },
  p11: { noms: ["ballon-0", "niveau-titulaire", "bilan", "sortie", "video", "cadeau", "sablier", "equipe", "objectif"] },
  p12: { noms: ["referent", "mobilite", "parents", "tapis", "glucides", "proteines", "vitamines", "badge-semaines-5", "notifications"] },
  // trois variantes par ligne : carte de joueur, référent, préparateur (ballon + haltère)
  p13: { noms: [null, "carte", null, "fil-referent", null, null, "fil-prepa", null, null] },
};

/** Dessins dont les blancs enfermés sont du vide, pas du papier. */
export const VIDER = ["trophee", "regularite", "regles", "cadenas", "badge-record-battu", "medaille", "niveau-mvp", "defi-corde", "mobilite"];
