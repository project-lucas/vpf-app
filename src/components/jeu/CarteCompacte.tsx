"use client";

import { levelIllu, levelTitle } from "@/lib/gamification";
import { Illu } from "./Illu";
import { useJeu } from "./Jeu";

/** La carte du joueur en une bande, en tête de « Ma carte » : la toucher
 *  l'ouvre en grand, telle qu'on la montre à ses coéquipiers. */
export function CarteCompacte({
  prenom,
  nom,
  ligne,
  avatarUrl,
  note,
  onOuvrir,
}: {
  prenom: string;
  nom: string;
  /** poste et catégorie */
  ligne: string;
  avatarUrl: string | null;
  note: number;
  onOuvrir: () => void;
}) {
  const { xp } = useJeu();
  return (
    <button
      type="button"
      onClick={onOuvrir}
      aria-haspopup="dialog"
      aria-label={`Voir ma carte en grand. ${prenom} ${nom}, note globale ${note}, ${levelTitle(xp.level)} niveau ${xp.level}`}
      className="ed-nuit flex w-full items-center gap-4 border-2 border-b-[5px] border-[#050919] px-4 py-3.5 text-left transition-transform active:translate-y-0.5"
    >
      <span className="relative shrink-0">
        <span className="flex h-[68px] w-[68px] items-center justify-center overflow-hidden rounded-full border-[3px] border-warm bg-ink2">
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <span className="ed-display text-[28px] text-white">
              {prenom[0] ?? ""}
              {nom[0] ?? ""}
            </span>
          )}
        </span>
        <Illu
          nom={levelIllu(xp.level)}
          taille={36}
          className="absolute -bottom-2 -right-2.5 drop-shadow-[0_2px_4px_rgba(0,0,0,.4)]"
          priority
        />
      </span>
      <span className="min-w-0 flex-1">
        {/* un nom long passe à la ligne : on ne coupe pas le nom d'un joueur */}
        <span className={`ed-display line-clamp-2 text-white ${`${prenom} ${nom}`.length > 9 ? "text-[21px]" : "text-[25px]"}`}>
          {prenom} {nom}
        </span>
        {ligne && <span className="mt-0.5 block truncate text-[13px] text-white/75">{ligne}</span>}
        <span className="mt-2 block h-2.5 overflow-hidden rounded-full bg-white/15">
          <i
            className="block h-full rounded-full bg-warm transition-[width] duration-700 ease-out"
            style={{ width: `${Math.max(3, (xp.levelXp / xp.levelTarget) * 100)}%` }}
          />
        </span>
        <span className="mt-1 block truncate text-[13px] font-semibold text-white/75">
          {levelTitle(xp.level)} {xp.level}
        </span>
      </span>
      <span className="shrink-0 text-center">
        <span className="ed-display block text-[50px] leading-[0.85] text-warm">{note}</span>
        <span className="mt-1.5 block text-[13px] font-semibold text-white/75">Note</span>
      </span>
    </button>
  );
}
