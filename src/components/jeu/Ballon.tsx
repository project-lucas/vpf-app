"use client";

import { useState } from "react";
import { palierSerie } from "@/lib/jeu/serie";
import { Illu } from "./Illu";

/**
 * Le ballon de la série. Animé (WebP en boucle) à partir de `scripts/ballons-animes.mjs`,
 * fixe si le joueur a demandé moins de mouvement ou si l'animation manque.
 */
export function Ballon({
  jours,
  taille = 28,
  anime = true,
  className = "",
}: {
  jours: number;
  taille?: number;
  anime?: boolean;
  className?: string;
}) {
  const { key } = palierSerie(jours);
  // la barre du haut s'affiche partout : elle prend la version légère
  const fichier = taille <= 48 ? `${key}-mini` : key;
  const [absent, setAbsent] = useState(false);
  if (!anime || absent) return <Illu nom={key} taille={taille} className={className} />;
  return (
    // `picture` : le navigateur choisit l'image fixe sans jamais charger l'animée
    <picture className={`block shrink-0 ${className}`} style={{ width: taille, height: taille }}>
      <source media="(prefers-reduced-motion: reduce)" srcSet={`/jeu/${key}.webp`} />
      <img
        src={`/jeu/anime/${fichier}.webp`}
        alt=""
        aria-hidden
        width={taille}
        height={taille}
        draggable={false}
        // l'erreur peut tomber avant que React n'écoute : on la relit au montage
        ref={(el) => {
          if (el?.complete && el.naturalWidth === 0) setAbsent(true);
        }}
        onError={() => setAbsent(true)}
        className="pointer-events-none block h-full w-full select-none object-contain"
      />
    </picture>
  );
}
