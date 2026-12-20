import type { HygieneCriterion } from "@/lib/types";

/** L'illustration de chaque critère (/public/jeu), saisie et moyennes. */
export const ILLU_CRITERE: Record<HygieneCriterion, string> = {
  hydration: "hydratation",
  carbs: "glucides",
  proteins: "proteines",
  vitamins: "vitamines",
};
