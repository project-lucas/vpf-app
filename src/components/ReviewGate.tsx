"use client";

import { Illu } from "@/components/jeu/Illu";
import { Modal } from "@/components/ui/Modal";
import { WeeklyReviewForm } from "@/components/planning/WeeklyReviewForm";

/**
 * Le bilan de la semaine en pop-up bloquant (0043) : dès le dimanche 18 h,
 * puis tant qu'il manque, l'écran joueur s'ouvre dessus et ne se ferme pas
 * sans lui. Pas de croix, pas d'Échap, pas de clic à côté : on remplit, et on
 * passe à la suite. Le formulaire est celui du planning.
 */
export function ReviewGate({
  weekStart,
  weekLabel,
  isCatchUp,
  onDone,
}: {
  weekStart: string;
  weekLabel: string;
  isCatchUp: boolean;
  onDone: () => void;
}) {
  return (
    <Modal open title="Bilan de la semaine" variant="retro">
      <div className="-mt-1 mb-4 flex items-center gap-3">
        <Illu nom="bilan" taille={76} />
        <p className="text-[14px] leading-relaxed text-meta">
          {isCatchUp
            ? `Il manque celui de la semaine ${weekLabel}. Deux minutes, et tu continues.`
            : `Semaine ${weekLabel}. Deux minutes : ton coach le lit et te répond.`}
        </p>
      </div>
      <WeeklyReviewForm
        initialWentWell=""
        initialToImprove=""
        initialHealthStatus=""
        initialHealthNote=""
        weekStart={weekStart}
        onDone={onDone}
      />
    </Modal>
  );
}
