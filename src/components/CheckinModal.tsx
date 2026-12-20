"use client";

import { useState } from "react";
import { submitCheckin } from "@/app/actions/player";
import { Illu } from "@/components/jeu/Illu";
import { EdButton } from "@/components/editorial/forms";
import { Modal } from "@/components/ui/Modal";
import { tapFeedback } from "@/lib/feedback";
import type { CheckinQuestion } from "@/lib/types";

const QUESTIONS: Record<CheckinQuestion, { titre: string; illu: string; bas: string; haut: string }> = {
  energy: { titre: "Ton énergie ?", illu: "xp", bas: "épuisé", haut: "à fond" },
  pain: { titre: "Des douleurs ?", illu: "genou", bas: "aucune", haut: "très fortes" },
};

/** Le petit check tous les cinq jours : une note sur 10, deux taps. */
export function CheckinModal({ question }: { question: CheckinQuestion }) {
  const [open, setOpen] = useState(true);
  const [score, setScore] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const q = QUESTIONS[question];

  async function handleSubmit() {
    if (score === null) return;
    setLoading(true);
    setError("");
    const result = await submitCheckin(question, score);
    setLoading(false);
    if (result.ok) setOpen(false);
    else setError(result.error);
  }

  return (
    <Modal open={open} onClose={() => setOpen(false)} title={q.titre} variant="retro">
      <div className="-mt-1 flex items-center gap-4">
        <Illu nom={q.illu} taille={84} />
        <p className="text-[15px] leading-relaxed text-meta">
          En ce moment, de 0 ({q.bas}) à 10 ({q.haut}). Ton coach adapte ta semaine.
        </p>
      </div>
      <div role="group" aria-label={q.titre} className="mt-4 grid grid-cols-6 gap-1.5">
        {Array.from({ length: 11 }, (_, i) => (
          <button
            key={i}
            type="button"
            aria-pressed={score === i}
            onClick={() => {
              tapFeedback();
              setScore(i);
            }}
            className={`ed-value h-12 rounded-xl border-2 text-[20px] transition-transform active:scale-95 ${
              score === i ? "border-ink bg-ink text-white" : "border-bord bg-card text-ink"
            }`}
          >
            {i}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="mt-3 text-[14px] font-semibold text-danger">
          {error}
        </p>
      )}
      <EdButton variant="red" full className="mt-5" disabled={score === null || loading} onClick={handleSubmit}>
        {loading ? "Envoi…" : "Valider"}
      </EdButton>
    </Modal>
  );
}
