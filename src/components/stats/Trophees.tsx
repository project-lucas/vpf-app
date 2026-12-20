"use client";

import { useEffect, useState } from "react";
import { ChevronLeft } from "lucide-react";
import { badgeIllu, type BadgeStatus } from "@/lib/gamification";
import { Barre } from "@/components/editorial/primitives";
import { Illu } from "@/components/jeu/Illu";
import { useJeu } from "@/components/jeu/Jeu";

/** Un trophée tout neuf se fête une fois par appareil, dès l'ouverture de
 *  l'onglet Stats (la vitrine, elle, est dans une fenêtre). */
export function useFeteTrophees(badges: BadgeStatus[], joueurId: string) {
  const { feter } = useJeu();
  const cles = badges
    .filter((b) => b.earned)
    .map((b) => b.key)
    .join(",");

  useEffect(() => {
    const cle = `vpf-seen-badges:${joueurId}`;
    const acquis = cles ? cles.split(",") : [];
    let vus: string[] | null = null;
    try {
      const lu: unknown = JSON.parse(localStorage.getItem(cle) ?? "null");
      if (Array.isArray(lu)) vus = lu;
      localStorage.setItem(cle, JSON.stringify(acquis));
    } catch {
      return; // stockage coupé : pas de fête, pas d'erreur
    }
    // première visite sur cet appareil : on mémorise sans célébrer
    if (!vus) return;
    const neufs = badges.filter((b) => b.earned && !vus.includes(b.key));
    if (neufs.length === 0) return;
    feter({
      illu: badgeIllu(neufs[0].key),
      surtitre: neufs.length > 1 ? `${neufs.length} trophées gagnés` : "Trophée gagné",
      titre: neufs[0].label,
      phrase:
        neufs.length > 1
          ? `Et aussi : ${neufs.slice(1).map((b) => b.label).join(", ")}.`
          : neufs[0].description,
    });
    // `cles` résume `badges` : on ne rejoue qu'au changement réel
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cles, joueurId, feter]);
}

/**
 * La vitrine : les trophées gagnés en couleur, les autres en silhouette. En
 * toucher un montre ce qu'il récompense et ce qu'il reste à faire.
 */
export function Trophees({ badges }: { badges: BadgeStatus[] }) {
  const [ouvert, setOuvert] = useState<BadgeStatus | null>(null);

  if (ouvert) {
    return (
      <div className="animate-rise-in pb-1">
        <button
          type="button"
          onClick={() => setOuvert(null)}
          className="-ml-2 -mt-3 flex min-h-11 items-center gap-1 text-[14px] font-semibold text-meta"
        >
          <ChevronLeft size={20} aria-hidden /> Tous mes trophées
        </button>
        <div className="flex flex-col items-center text-center">
          <Illu
            nom={badgeIllu(ouvert.key)}
            taille={140}
            className={ouvert.earned ? "" : "opacity-40 grayscale"}
          />
          <p className="ed-display mt-4 text-[32px]">{ouvert.label}</p>
          <p className="mt-2 text-[15px] leading-relaxed text-meta">{ouvert.description}</p>
          {ouvert.earned ? (
            <p className="ed-value mt-3 text-[20px] text-or-encre">Gagné</p>
          ) : ouvert.progress ? (
            <div className="mt-4 w-full">
              <Barre
                valeur={ouvert.progress.current}
                max={ouvert.progress.target}
                hauteur={12}
                label={ouvert.label}
              />
              <p className="ed-value mt-2 text-[20px]">
                {ouvert.progress.current}/{ouvert.progress.target}
              </p>
            </div>
          ) : (
            <p className="ed-value mt-3 text-[20px] text-meta">À toi de jouer</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <ul className="grid grid-cols-4 gap-x-2 gap-y-4">
      {badges.map((b) => (
        <li key={b.key}>
          <button
            type="button"
            onClick={() => setOuvert(b)}
            className="flex w-full flex-col items-center text-center transition-transform active:scale-95"
          >
            <Illu
              nom={badgeIllu(b.key)}
              taille={58}
              alt={b.earned ? "" : "À gagner"}
              className={b.earned ? "" : "opacity-30 grayscale"}
            />
            <span className={`mt-1.5 text-[13px] font-semibold leading-tight ${b.earned ? "" : "text-meta"}`}>
              {b.label}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
