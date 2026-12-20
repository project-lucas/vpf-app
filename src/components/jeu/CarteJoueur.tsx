"use client";

import { levelIllu, levelTitle } from "@/lib/gamification";
import { Tricolore } from "@/components/editorial/primitives";
import { Ballon } from "./Ballon";
import { Illu } from "./Illu";
import { useJeu } from "./Jeu";

/**
 * La carte du joueur : la note globale en or, son écusson, sa photo, son
 * poste. C'est ce qu'il montre à ses coéquipiers, d'où le bloc navy plein.
 */
export function CarteJoueur({
  prenom,
  nom,
  position,
  club,
  categorie,
  avatarUrl,
  note,
  tendance,
}: {
  prenom: string;
  nom: string;
  position: string | null;
  club: string | null;
  categorie: string | null;
  avatarUrl: string | null;
  note: number;
  tendance: number;
}) {
  const { xp, serie } = useJeu();
  return (
    <section
      aria-label="Ma carte de joueur"
      className="ed-nuit relative overflow-hidden border-2 border-b-[6px] border-[#050919] p-5"
    >
      {/* numéro géant en filigrane, derrière la photo */}
      <span
        aria-hidden
        className="ed-display pointer-events-none absolute -right-3 -top-6 text-[190px] text-white/[0.05]"
      >
        {note}
      </span>

      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Tricolore />
          <p className="ed-display mt-3 text-[92px] leading-[0.78] text-warm">{note}</p>
          <p className="mt-2.5 flex items-center gap-2 text-[14px] font-semibold text-white/80">
            Note globale
            {tendance !== 0 && (
              <span className={`ed-value text-[17px] ${tendance > 0 ? "text-[#5fd08a]" : "text-[#ff8d95]"}`}>
                {tendance > 0 ? "▲" : "▼"} {Math.abs(tendance)}
              </span>
            )}
          </p>
        </div>
        <div className="relative shrink-0">
          <span className="flex h-[124px] w-[124px] items-center justify-center overflow-hidden rounded-full border-4 border-warm bg-ink2">
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <span className="ed-display text-[52px] text-white">
                {prenom[0] ?? ""}
                {nom[0] ?? ""}
              </span>
            )}
          </span>
          <Illu
            nom={levelIllu(xp.level)}
            taille={62}
            className="absolute -bottom-3 -left-4 drop-shadow-[0_3px_6px_rgba(0,0,0,.4)]"
            priority
          />
        </div>
      </div>

      <h1 className="ed-display relative mt-5 text-[38px] text-white">
        {prenom} {nom}
      </h1>
      <p className="relative mt-1.5 text-[14px] text-white/75">
        {[position, categorie, club].filter(Boolean).join(" · ")}
      </p>

      <div className="relative mt-5 flex items-end gap-5">
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="ed-value min-w-0 truncate text-[20px] text-white">
              {levelTitle(xp.level)} {xp.level}
            </span>
            <span className="shrink-0 text-[13px] font-semibold tabular-nums text-white/70">
              encore {xp.levelTarget - xp.levelXp} XP
            </span>
          </div>
          <div className="mt-2 h-3 overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-warm transition-[width] duration-700 ease-out"
              style={{ width: `${Math.max(3, (xp.levelXp / xp.levelTarget) * 100)}%` }}
            />
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Ballon jours={serie} taille={46} />
          <span className="ed-value text-[32px] text-white">{serie}</span>
        </div>
      </div>
    </section>
  );
}
