"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { levelIllu, levelTitle } from "@/lib/gamification";
import { Illu } from "./Illu";
import { Ballon } from "./Ballon";
import { useJeu } from "./Jeu";
import { MenuJoueur, type MenuInfos } from "./MenuJoueur";
import { SerieFenetre } from "./SerieFenetre";

/**
 * La barre du haut, sur tous les écrans joueur : menu, niveau et XP (la cible
 * des pastilles qui volent), série. Collée en haut : on voit toujours monter
 * sa barre, même au milieu d'une longue liste.
 */
export function BarreHaut({ infos, meilleureSerie }: { infos: MenuInfos; meilleureSerie: number }) {
  const { xp, serie, serieFaite } = useJeu();
  const [menu, setMenu] = useState(false);
  const [fenetreSerie, setFenetreSerie] = useState(false);
  const pathname = usePathname();
  const pastille = infos.annoncesNonLues > 0;
  // une discussion ouverte prend tout l'écran : pas de barre
  if (pathname.startsWith("/messages/")) return null;

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-hair bg-paper/95 pt-[env(safe-area-inset-top)] backdrop-blur-sm">
        <div className="mx-auto flex h-[58px] w-full max-w-3xl items-center gap-2.5 px-4">
          <button
            type="button"
            onClick={() => setMenu(true)}
            aria-label={
              pastille ? `Ouvrir le menu, ${infos.annoncesNonLues} message(s) du club à lire` : "Ouvrir le menu"
            }
            aria-expanded={menu}
            className="relative -ml-1.5 flex h-11 w-11 shrink-0 flex-col items-center justify-center gap-[5px] rounded-xl active:bg-ink/5"
          >
            <i className="block h-[3px] w-[22px] -skew-x-[18deg] bg-ink" />
            <i className="block h-[3px] w-[22px] -skew-x-[18deg] bg-ink" />
            <i className="block h-[3px] w-[14px] -translate-x-1 -skew-x-[18deg] bg-orange" />
            {pastille && (
              <span className="absolute right-0.5 top-1 h-3 w-3 rounded-full border-2 border-paper bg-orange" />
            )}
          </button>

          <Link
            href="/carte"
            className="flex min-w-0 flex-1 items-center gap-2"
            aria-label={`Niveau ${xp.level}, ${levelTitle(xp.level)} : ${xp.levelXp} XP sur ${xp.levelTarget}`}
          >
            <Illu nom={levelIllu(xp.level)} taille={40} priority />
            <span id="jeu-barre-xp" className="min-w-0 flex-1">
              <span className="flex items-baseline justify-between gap-2">
                <span className="ed-value whitespace-nowrap text-[17px]">Niv. {xp.level}</span>
                <span className="whitespace-nowrap text-[12px] font-semibold tabular-nums text-meta max-[350px]:hidden">
                  {xp.levelXp}/{xp.levelTarget} XP
                </span>
              </span>
              <span className="relative mt-1 block h-[9px] w-full overflow-hidden rounded-full bg-tan">
                <span
                  className="absolute inset-y-0 left-0 rounded-full bg-warm transition-[width] duration-500 ease-out"
                  style={{ width: `${Math.max(3, (xp.levelXp / xp.levelTarget) * 100)}%` }}
                >
                  <i className="absolute inset-x-1 top-[2px] block h-[2px] rounded-full bg-white/55" />
                </span>
              </span>
            </span>
          </Link>

          <button
            type="button"
            onClick={() => setFenetreSerie(true)}
            aria-label={`Série : ${serie} jour${serie > 1 ? "s" : ""} de suite`}
            className="-mr-1 flex h-11 shrink-0 items-center gap-1 rounded-xl pl-1 pr-1.5 active:bg-ink/5"
          >
            <Ballon
              jours={serie}
              taille={36}
              // le ballon s'anime une fois la journée nourrie : une raison d'agir
              anime={serieFaite}
              className={serieFaite ? "" : "opacity-80"}
            />
            <span className={`ed-value text-[25px] ${serieFaite ? "text-ink" : "text-muted"}`}>
              {serie}
            </span>
          </button>
        </div>
      </header>
      <MenuJoueur ouvert={menu} onFermer={() => setMenu(false)} infos={infos} />
      <SerieFenetre
        ouverte={fenetreSerie}
        onFermer={() => setFenetreSerie(false)}
        meilleure={meilleureSerie}
      />
    </>
  );
}
