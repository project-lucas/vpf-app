"use client";

import { useRef, useState } from "react";
import { submitWeeklyReview } from "@/app/actions/player";
import { REVIEW_HEALTH_LABELS, REVIEW_HEALTH_NOTE_MAX_LENGTH } from "@/lib/constants";
import { EdButton, EdField, EdTextarea } from "@/components/editorial/forms";
import { Illu } from "@/components/jeu/Illu";
import { useJeu } from "@/components/jeu/Jeu";
import { XP_VALUES } from "@/lib/gamification";
import type { ReviewHealthStatus } from "@/lib/types";

const HEALTH_CHOICES = Object.entries(REVIEW_HEALTH_LABELS) as [
  Exclude<ReviewHealthStatus, "">,
  string,
][];

const ILLU_SANTE: Record<Exclude<ReviewHealthStatus, "">, string> = {
  ok: "force",
  gene: "genou",
  blessure: "prevention",
};

export function WeeklyReviewForm({
  initialWentWell,
  initialToImprove,
  initialHealthStatus,
  initialHealthNote,
  weekStart,
  onDone,
}: {
  initialWentWell: string;
  initialToImprove: string;
  initialHealthStatus: ReviewHealthStatus;
  initialHealthNote: string;
  /** semaine visée (lundi, "YYYY-MM-DD") — la courante, ou la passée en rattrapage */
  weekStart: string;
  /** appelé après un enregistrement réussi (ex. fermeture de la modale) */
  onDone?: () => void;
}) {
  const [wentWell, setWentWell] = useState(initialWentWell);
  const [toImprove, setToImprove] = useState(initialToImprove);
  const [healthStatus, setHealthStatus] = useState<ReviewHealthStatus>(initialHealthStatus);
  const [healthNote, setHealthNote] = useState(initialHealthNote);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { gagner } = useJeu();
  const pied = useRef<HTMLDivElement>(null);
  // le premier envoi rapporte ; le compléter ensuite, non
  const nouveau = initialHealthStatus === "" && !initialWentWell && !initialToImprove;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!healthStatus) {
      setError("Indique comment va ton corps cette semaine.");
      return;
    }
    setLoading(true);
    const result = await submitWeeklyReview(
      wentWell,
      toImprove,
      healthStatus,
      healthNote,
      weekStart
    );
    setLoading(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    if (nouveau) gagner(XP_VALUES.bilan, "mental", pied.current);
    onDone?.();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <EdField label="Qu'as-tu bien fait cette semaine ?">
        <EdTextarea
          value={wentWell}
          onChange={(e) => setWentWell(e.target.value)}
          placeholder="Tes points forts de la semaine…"
        />
      </EdField>
      <EdField label="Que dois-tu améliorer ?">
        <EdTextarea
          value={toImprove}
          onChange={(e) => setToImprove(e.target.value)}
          placeholder="Tes axes de progression…"
        />
      </EdField>

      {/* Question santé : blessure / gêne / tout va bien — l'info que le coach
          attend chaque semaine pour adapter la charge */}
      <div>
        <p className="mb-1.5 text-[13px] font-semibold text-ink">Comment va ton corps ?</p>
        <div className="grid grid-cols-3 gap-2">
          {HEALTH_CHOICES.map(([value, label]) => {
            const actif = healthStatus === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => setHealthStatus(value)}
                aria-pressed={actif}
                className={`flex flex-col items-center rounded-2xl border-2 px-1 pb-2 pt-2.5 transition-transform active:scale-95 ${
                  actif
                    ? value === "ok"
                      ? "border-ink bg-paper text-ink"
                      : "border-orange bg-paper text-orange"
                    : "border-bord bg-card text-meta"
                }`}
              >
                <Illu nom={ILLU_SANTE[value]} taille={46} className={healthStatus && !actif ? "opacity-50" : ""} />
                <span className="ed-value mt-1.5 text-[15px] leading-[1.05]">{label}</span>
              </button>
            );
          })}
        </div>
        {healthStatus && healthStatus !== "ok" && (
          <EdTextarea
            value={healthNote}
            onChange={(e) => setHealthNote(e.target.value.slice(0, REVIEW_HEALTH_NOTE_MAX_LENGTH))}
            aria-label="Précise où et depuis quand"
            placeholder={
              healthStatus === "blessure"
                ? "Où es-tu blessé ? Depuis quand ?"
                : "Où as-tu une gêne ? Quand la ressens-tu ?"
            }
            className="mt-2 !min-h-16"
          />
        )}
      </div>

      {error && (
        <p role="alert" className="text-[14px] font-semibold text-danger">
          {error}
        </p>
      )}
      <div ref={pied}>
        <EdButton type="submit" full variant="red" disabled={loading}>
          {loading ? (
            "Envoi…"
          ) : nouveau ? (
            <span>
              Envoyer <span className="text-[17px] text-white/85">+{XP_VALUES.bilan} XP</span>
            </span>
          ) : (
            "Enregistrer"
          )}
        </EdButton>
      </div>
    </form>
  );
}
