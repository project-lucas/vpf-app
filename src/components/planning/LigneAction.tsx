"use client";

import { CheckIcon } from "@/components/icons";
import { Illu } from "@/components/jeu/Illu";

/**
 * Une action du planning : illustration, nom, heure, XP, case. La même ligne
 * sert aux événements, à la note du soir et au bilan du dimanche.
 */
export function LigneAction({
  illu,
  titre,
  detail,
  xp,
  fait,
  couleur,
  rappel = false,
  onOuvrir,
  onCocher,
  coche,
}: {
  illu: string;
  titre: string;
  detail: string;
  xp?: number;
  fait: boolean;
  /** couleur du domaine, prise par la case une fois cochée */
  couleur: string;
  /** l'heure est venue : la ligne se signale */
  rappel?: boolean;
  onOuvrir: () => void;
  /** absent : la ligne s'ouvre, elle ne se coche pas */
  onCocher?: (bouton: HTMLElement) => void;
  /** libellé de la case pour les lecteurs d'écran */
  coche?: string;
}) {
  const caseVisuelle = (
    <span
      className={`flex h-[34px] w-[34px] items-center justify-center rounded-[11px] border-2 transition-colors ${
        fait ? "text-white" : rappel ? "border-orange bg-card" : "border-[#b9c0d4] bg-card"
      }`}
      style={fait ? { background: couleur, borderColor: couleur } : undefined}
    >
      {fait && <CheckIcon size={20} strokeWidth={3} className="animate-pop" />}
    </span>
  );
  return (
    <li className="flex items-center">
      <button
        type="button"
        onClick={onOuvrir}
        className="flex min-h-[60px] min-w-0 flex-1 items-center gap-3 py-1.5 text-left"
      >
        <Illu nom={illu} taille={44} className={fait ? "opacity-45" : ""} />
        <span className="min-w-0 flex-1">
          <span
            className={`ed-value block text-[20px] leading-[1.05] ${fait ? "text-meta line-through decoration-2" : "text-ink"}`}
          >
            {titre}
          </span>
          <span className={`mt-1 block text-[13px] ${rappel ? "font-semibold text-orange" : "text-meta"}`}>
            {detail}
          </span>
        </span>
        {xp && !fait ? (
          <span className="ed-value shrink-0 text-[18px] text-or-encre">+{xp}</span>
        ) : null}
        {!onCocher && <span className="shrink-0">{caseVisuelle}</span>}
      </button>
      {onCocher && (
        <button
          type="button"
          aria-pressed={fait}
          aria-label={coche ?? (fait ? `Remettre à faire : ${titre}` : `Marquer fait : ${titre}`)}
          onClick={(e) => onCocher(e.currentTarget)}
          className="-mr-2 flex h-[52px] w-[52px] shrink-0 items-center justify-center transition-transform active:scale-90"
        >
          {caseVisuelle}
        </button>
      )}
    </li>
  );
}
