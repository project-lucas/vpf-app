"use client";

import Link from "next/link";
import { ouvreFeedback } from "@/lib/feedback";
import { CheckIcon } from "@/components/icons";
import { Burger } from "./Burger";
import { Illu } from "./Illu";

export interface IconeFlottante {
  cle: string;
  illu: string;
  label: string;
  /** ce qui attend : rouge = à faire, or = à prendre, « ok » = déjà fait */
  badge?: { texte: string; ton: "rouge" | "or" } | "ok" | null;
  /** lu à la place du badge par les lecteurs d'écran */
  aide?: string;
  href?: string;
  /** trois barres (le burger) au lieu d'une illustration */
  burger?: boolean;
}

/**
 * Les raccourcis d'un écran, posés au-dessus de la barre du bas : des
 * illustrations sans fond qui flottent sur la page et ouvrent une fenêtre. Ils
 * remplacent les blocs empilés, pour que chaque onglet tienne sur un écran.
 * Cinq au plus, nom écrit dessous : on doit savoir ce qu'on touche.
 */
export function IconesFlottantes({
  icones,
  onOuvrir,
}: {
  icones: IconeFlottante[];
  onOuvrir: (cle: string) => void;
}) {
  if (icones.length === 0) return null;
  return (
    <>
      {/* la place que prend la rangée, en plus du pied de page de la coque */}
      <div aria-hidden className="h-[calc(30px+env(safe-area-inset-bottom))]" />
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-30 bg-gradient-to-t from-paper from-60% to-transparent pb-3.5 pt-5">
        <div
          role="group"
          aria-label="Raccourcis"
          className="mx-auto flex max-w-3xl justify-end px-2 sm:gap-2 sm:px-6"
        >
          {icones.map((i) => {
            const badge = i.badge;
            const contenu = (
              <>
                <span
                  className={`relative transition-transform duration-200 ease-[cubic-bezier(.3,1.6,.6,1)] group-active:scale-90 motion-reduce:transition-none ${
                    badge && badge !== "ok" && badge.ton === "or" ? "jeu-coffre-pret" : ""
                  }`}
                >
                  {i.burger ? (
                    <span
                      data-burger
                      className="flex h-[52px] w-[52px] items-center justify-center drop-shadow-[0_5px_5px_rgba(10,18,48,.2)]"
                    >
                      <Burger grand />
                    </span>
                  ) : (
                    <Illu
                      nom={i.illu}
                      taille={52}
                      priority
                      className="drop-shadow-[0_5px_5px_rgba(10,18,48,.2)]"
                    />
                  )}
                  {badge && (
                    <span
                      aria-hidden
                      className={`ed-value absolute -right-2 -top-1.5 flex h-[22px] min-w-[22px] items-center justify-center rounded-full border-2 border-paper px-1 text-[14px] leading-none ${
                        badge === "ok"
                          ? "bg-success text-white"
                          : badge.ton === "or"
                            ? "bg-warm text-ink"
                            : "bg-orange text-white"
                      }`}
                    >
                      {badge === "ok" ? <CheckIcon size={12} /> : badge.texte}
                    </span>
                  )}
                </span>
                <span className="-mt-0.5 max-w-full truncate text-[13px] font-bold leading-[18px] text-ink">
                  {i.label}
                </span>
                {i.aide && <span className="sr-only">, {i.aide}</span>}
              </>
            );
            const classe =
              "group pointer-events-auto flex min-h-[68px] w-[76px] min-w-0 shrink flex-col items-center justify-end text-center";
            return i.href ? (
              <Link key={i.cle} href={i.href} className={classe}>
                {contenu}
              </Link>
            ) : (
              <button
                key={i.cle}
                type="button"
                onClick={() => {
                  ouvreFeedback();
                  onOuvrir(i.cle);
                }}
                aria-haspopup="dialog"
                className={classe}
              >
                {contenu}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
