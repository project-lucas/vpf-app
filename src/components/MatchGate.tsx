"use client";

import { useState, useTransition } from "react";
import { answerMatchWeekend } from "@/app/actions/player";
import { Modal } from "@/components/ui/Modal";
import { MatchStatForm } from "@/components/match/MatchStatForm";
import { useFeuilleEnregistree } from "@/components/match/FeuilleMatch";
import { Illu } from "@/components/jeu/Illu";
import { parisNow } from "@/lib/dates";
import type { DueMatch, MatchWeekendAnswer } from "@/lib/player-gates";

/**
 * La feuille de match du week-end en pop-up (0044) : dès le samedi 18 h,
 * l'écran joueur s'ouvre sur ses stats à saisir. Pas de croix, mais trois
 * sorties honnêtes en bas : « Je n'ai pas joué », « Mon match est demain »
 * (le pop-up revient le dimanche 18 h, avec le bilan) et « Pas de match ce
 * week-end ». Chaque réponse est enregistrée : on ne redemande pas.
 */
export function MatchGate({ due, onDone }: { due: DueMatch; onDone: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const today = parisNow().date;
  const enregistree = useFeuilleEnregistree();

  function answer(value: MatchWeekendAnswer) {
    setError(null);
    startTransition(async () => {
      const result = await answerMatchWeekend(due.weekStart, value);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onDone();
    });
  }

  const choice =
    "min-h-12 w-full rounded-[14px] border-2 border-bord bg-card px-3 text-[15px] font-semibold text-ink active:bg-tan disabled:opacity-60";

  return (
    <Modal
      open
      title={
        <span className="inline-flex items-center gap-2">
          <Illu nom="match" taille={44} />
          Ta feuille de match
        </span>
      }
      variant="retro"
    >
      <p className="mb-4 text-[14px] leading-relaxed text-meta">
        {due.deferred
          ? "Tu nous avais dit que ton match était aujourd'hui : remplis ta feuille maintenant, une minute suffit."
          : "C'est le week-end ! Si tu as joué, remplis ta feuille de match : minutes, tirs, lancers francs. Sinon, dis-nous où tu en es juste en dessous."}
      </p>
      <MatchStatForm
        initialDate={today <= due.sunday ? today : due.sunday}
        minDate={due.saturday}
        onSuccess={(battus, exploits) => {
          onDone();
          enregistree(battus, exploits);
        }}
      />
      {error && (
        <p className="mt-3 text-[14px] font-semibold text-danger">
          {error}
        </p>
      )}
      <div className="mt-4 space-y-2 border-t border-hair pt-4">
        <button type="button" onClick={() => answer("not_played")} disabled={isPending} className={choice}>
          Je n&apos;ai pas joué
        </button>
        {!due.isSunday && (
          <button type="button" onClick={() => answer("tomorrow")} disabled={isPending} className={choice}>
            Mon match est demain
          </button>
        )}
        <button type="button" onClick={() => answer("no_match")} disabled={isPending} className={choice}>
          Pas de match ce week-end
        </button>
      </div>
    </Modal>
  );
}
