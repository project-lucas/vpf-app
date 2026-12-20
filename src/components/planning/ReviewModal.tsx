"use client";

import { Modal } from "@/components/ui/Modal";
import { WeeklyReviewForm } from "./WeeklyReviewForm";
import type { ReviewHealthStatus } from "@/lib/types";

/** Contenu du bilan visé, partagé par l'icône et le rendez-vous du dimanche. */
export interface WeeklyReviewState {
  hasReview: boolean;
  initialWentWell: string;
  initialToImprove: string;
  initialHealthStatus: ReviewHealthStatus;
  initialHealthNote: string;
  /** lundi de la semaine visée ("YYYY-MM-DD") : la courante, ou la passée en rattrapage */
  weekStart: string;
  /** « du 31 août au 6 septembre » — la semaine visée, écrite en toutes lettres */
  weekLabel: string;
  /** on rattrape la semaine passée (lundi/mardi, bilan jamais rendu) */
  isCatchUp: boolean;
}

/** Modale du bilan — même formulaire quelle que soit la porte d'entrée. */
export function ReviewModal({
  open,
  onClose,
  review,
  reponse,
}: {
  open: boolean;
  onClose: () => void;
  review: WeeklyReviewState;
  /** ce que le coach a répondu au dernier bilan, lu ici avant d'écrire le suivant */
  reponse?: { texte: string; titre: string } | null;
}) {
  return (
    <Modal open={open} onClose={onClose} title="Bilan de la semaine" variant="retro">
      {reponse && (
        <div className="mb-5 border-b border-hair pb-4">
          <p className="text-[13px] font-semibold text-meta">{reponse.titre}</p>
          <p className="mt-1.5 whitespace-pre-wrap text-[15px] leading-relaxed">{reponse.texte}</p>
        </div>
      )}
      {/* La semaine visée est écrite noir sur blanc : le rendez-vous est le
          dimanche, mais on peut le rattraper le lundi — et un bilan rempli sur
          la mauvaise semaine laisse le coach avec une alerte insoluble. */}
      <p className="mb-4 text-[14px] leading-relaxed text-meta">
        {review.isCatchUp
          ? `Rattrapage de la semaine ${review.weekLabel} : ce que tu as bien fait, ce que tu veux améliorer, et comment va ton corps.`
          : `Semaine ${review.weekLabel}. Prends deux minutes : ce que tu as bien fait, ce que tu veux améliorer, et comment va ton corps.`}
      </p>
      <WeeklyReviewForm
        initialWentWell={review.initialWentWell}
        initialToImprove={review.initialToImprove}
        initialHealthStatus={review.initialHealthStatus}
        initialHealthNote={review.initialHealthNote}
        weekStart={review.weekStart}
        onDone={onClose}
      />
    </Modal>
  );
}
