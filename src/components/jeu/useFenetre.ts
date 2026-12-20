"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * La fenêtre ouverte d'un écran joueur (une à la fois), que ses icônes
 * flottantes ouvrent. Un lien peut l'ouvrir aussi : `/carte#ma-journee`,
 * `/planning#quetes`, `/dashboard#trophees`. L'ancre est retirée une fois lue,
 * sinon un retour arrière rouvrirait la fenêtre.
 */
export function useFenetre(ancres: Record<string, string>) {
  const [fenetre, ouvrir] = useState<string | null>(null);
  const cles = JSON.stringify(ancres);
  useEffect(() => {
    const lire = () => {
      const cible = (JSON.parse(cles) as Record<string, string>)[window.location.hash.slice(1)];
      if (!cible) return;
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
      ouvrir(cible);
    };
    lire();
    window.addEventListener("hashchange", lire);
    return () => window.removeEventListener("hashchange", lire);
  }, [cles]);
  const fermer = useCallback(() => ouvrir(null), []);
  return { fenetre, ouvrir, fermer };
}
