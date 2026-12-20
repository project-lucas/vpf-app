"use client";

import { usePathname } from "next/navigation";

/** Écrans joueur qui portent des icônes flottantes au-dessus de la barre du bas. */
const AVEC_ICONES = ["/carte", "/planning", "/dashboard"];

/**
 * Où poser un bandeau d'invite (notifications, installation) : au-dessus de la
 * barre du bas, et des icônes flottantes s'il y en a. `null` dans Messages du
 * joueur : il recouvrirait la zone de saisie, il attend l'écran suivant.
 */
export function usePlaceBandeau(): string | null {
  const ecran = usePathname();
  if (ecran.startsWith("/messages")) return null;
  return AVEC_ICONES.includes(ecran)
    ? "bottom-[calc(184px+env(safe-area-inset-bottom))]"
    : "bottom-[calc(92px+env(safe-area-inset-bottom))]";
}
