"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { MenuJoueur, type MenuEntree, type MenuInfos } from "./MenuJoueur";

interface OptionsMenu {
  /** d'où le menu se déplie : de la gauche (burger du haut) ou de la droite (icône flottante) */
  cote?: "gauche" | "droite";
  /** entrées propres à l'écran, posées en tête (ex. feuille de match sur Planning) */
  extras?: MenuEntree[];
}

interface MenuContexte {
  infos: MenuInfos;
  ouvert: boolean;
  ouvrir: (options?: OptionsMenu) => void;
  fermer: () => void;
}

const Contexte = createContext<MenuContexte | null>(null);

/** Le menu du joueur, ouvrable de partout : burger du haut, icône flottante de Planning. */
export function MenuProvider({ infos, children }: { infos: MenuInfos; children: ReactNode }) {
  const [ouvert, setOuvert] = useState(false);
  const [options, setOptions] = useState<OptionsMenu>({});
  const ouvrir = useCallback((o?: OptionsMenu) => {
    setOptions(o ?? {});
    setOuvert(true);
  }, []);
  const fermer = useCallback(() => setOuvert(false), []);
  const valeur = useMemo(() => ({ infos, ouvert, ouvrir, fermer }), [infos, ouvert, ouvrir, fermer]);
  return (
    <Contexte.Provider value={valeur}>
      {children}
      <MenuJoueur
        ouvert={ouvert}
        onFermer={fermer}
        infos={infos}
        cote={options.cote ?? "gauche"}
        extras={options.extras}
      />
    </Contexte.Provider>
  );
}

export function useMenu(): MenuContexte {
  const c = useContext(Contexte);
  if (!c) throw new Error("useMenu : hors de MenuProvider");
  return c;
}
