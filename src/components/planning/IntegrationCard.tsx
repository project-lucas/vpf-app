"use client";

import { useState, useTransition } from "react";
import { ChevronRight } from "lucide-react";
import { validateIntegrationTask } from "@/app/actions/integration";
import { CheckIcon } from "@/components/icons";
import { Modal } from "@/components/ui/Modal";
import { Illu } from "@/components/jeu/Illu";
import { successFeedback } from "@/lib/feedback";
import {
  INTEGRATION_ITEMS,
  INTEGRATION_LETTERS,
  INTEGRATION_WEEKS,
  integrationProgress,
  itemDone,
  type IntegrationItem,
  type IntegrationItemKey,
  type IntegrationRow,
} from "@/lib/integration";

const ILLU_TACHE: Record<IntegrationItemKey, string> = {
  visio: "video",
  revision: "scolaire",
  routine: "cheville",
  training: "technique",
  mobilite: "mobilite",
  prepa: "physique",
  match: "match",
  bilan: "bilan",
};

/**
 * « Mon intégration » en tête du Planning : une ligne qui dit où il en est et
 * ouvre les tâches de sa semaine (A à E), posées d'office. Les habitudes se valident d'un geste (une
 * case par session), le bilan, la feuille de match et la visio se valident
 * seuls. Tout valider ouvre la semaine suivante.
 */
export function IntegrationCard({ row }: { row: IntegrationRow }) {
  const progress = integrationProgress(row);
  // ce que le joueur vient de toucher, appliqué tout de suite (clé → nombre de sessions validées)
  const [local, setLocal] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);
  const [ouvert, setOuvert] = useState(false);
  const [, startTransition] = useTransition();

  if (!row.start || progress.finished || progress.currentIndex < 0) return null;
  const index = progress.currentIndex;
  const letter = INTEGRATION_LETTERS[index];
  const step = row.weeks[index];

  // les cinq semaines, comme les jours du planning : navy et or une fois faites
  const etapes = (
    <div className="grid grid-cols-5 gap-2 px-1" role="img" aria-label={`Semaine ${letter} sur E`}>
      {row.weeks.map((w, i) => (
        <span
          key={INTEGRATION_LETTERS[i]}
          className={`flex h-9 -skew-x-[11deg] items-center justify-center rounded-[7px] border-2 ${
            w.phase === "done"
              ? "border-ink bg-ink text-warm"
              : i === index
                ? "border-orange bg-card text-orange"
                : "border-bord bg-card text-meta"
          }`}
        >
          <span className="ed-value skew-x-[11deg] text-[18px]">
            {w.phase === "done" ? <CheckIcon size={18} strokeWidth={3.2} /> : INTEGRATION_LETTERS[i]}
          </span>
        </span>
      ))}
    </div>
  );

  const enFenetre = (resume: string, contenu: React.ReactNode) => (
    <>
      <button
        type="button"
        onClick={() => setOuvert(true)}
        aria-haspopup="dialog"
        className="flex min-h-[60px] w-full items-center gap-3 rounded-[20px] bg-card px-3.5 py-2 text-left"
      >
        <Illu nom="embleme" taille={42} />
        <span className="min-w-0 flex-1">
          <span className="ed-value block text-[18px] leading-tight">Mon intégration, semaine {letter}</span>
          <span className="mt-0.5 block text-[13px] text-meta">{resume}</span>
        </span>
        <ChevronRight size={20} aria-hidden className="shrink-0 text-meta" />
      </button>
      <Modal open={ouvert} onClose={() => setOuvert(false)} title="Mon intégration" variant="retro">
        {contenu}
      </Modal>
    </>
  );

  if (step.phase === "upcoming") {
    return enFenetre(
      "Elle démarre lundi",
      <>
        {etapes}
        <p className="mt-3 text-[15px] leading-relaxed text-meta">
          {index === 0
            ? "Ta semaine A démarre lundi."
            : `Semaine ${INTEGRATION_LETTERS[index - 1]} validée, bravo. La semaine ${letter} (${INTEGRATION_WEEKS[index].title.toLowerCase()}) démarre lundi.`}
        </p>
      </>
    );
  }

  const countOf = (it: IntegrationItem) => local[it.key] ?? it.count;
  const doneOf = (it: IntegrationItem) => itemDone({ ...it, count: countOf(it) });
  const left = step.items.filter((it) => !doneOf(it)).length;

  const tap = (it: IntegrationItem, filled: boolean) => {
    const before = countOf(it);
    // on ne peut annuler que ce qu'on a validé soi-même ici
    const tapsNow = it.taps + (before - it.count);
    if (filled && tapsNow <= 0) return;
    const next = filled ? before - 1 : before + 1;
    setError(null);
    setLocal((l) => ({ ...l, [it.key]: next }));
    if (!filled) successFeedback();
    startTransition(async () => {
      const r = await validateIntegrationTask(it.key, !filled);
      if (!r.ok) {
        setError(r.error);
        setLocal((l) => ({ ...l, [it.key]: before }));
      }
    });
  };

  return enFenetre(
    left === 0 ? "Tout est validé" : `Encore ${left} à valider`,
    <>
      {etapes}
      <ul className="mt-2 divide-y divide-hair">
        {step.items.map((it) => {
          const info = INTEGRATION_ITEMS[it.key];
          const done = doneOf(it);
          const count = Math.min(it.need, countOf(it));
          return (
            <li key={it.key} className="flex min-h-[64px] items-center gap-3 py-2">
              <Illu nom={ILLU_TACHE[it.key] ?? "objectif"} taille={44} className={done ? "opacity-45" : ""} />
              <span className="min-w-0 flex-1">
                <span
                  className={`ed-value block text-[18px] leading-[1.05] ${done ? "text-meta line-through decoration-2" : "text-ink"}`}
                >
                  {info.task}
                </span>
                <span className="mt-1 block text-[13px] leading-snug text-meta">
                  {done && it.note ? it.note : info.hint}
                </span>
              </span>
              {info.self && it.manual !== "done" ? (
                <span className="-mr-1.5 flex shrink-0 items-center">
                  {Array.from({ length: it.need }, (_, k) => {
                    const filled = k < count;
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() => tap(it, filled)}
                        aria-pressed={filled}
                        aria-label={`${info.task}${it.need > 1 ? `, session ${k + 1}` : ""} : ${filled ? "validée" : "valider"}`}
                        className="flex h-12 w-11 items-center justify-center transition-transform active:scale-90"
                      >
                        <span
                          className={`ed-value flex h-[34px] w-[34px] items-center justify-center rounded-[11px] border-2 text-[16px] ${
                            filled ? "border-ink bg-ink text-warm" : "border-[#b9c0d4] bg-card text-meta"
                          }`}
                        >
                          {filled ? (
                            <CheckIcon size={20} strokeWidth={3} className="animate-pop" />
                          ) : it.need > 1 ? (
                            k + 1
                          ) : null}
                        </span>
                      </button>
                    );
                  })}
                </span>
              ) : done ? (
                <CheckIcon size={24} strokeWidth={3} className="shrink-0 text-warm" />
              ) : null}
            </li>
          );
        })}
      </ul>
      {error && (
        <p role="alert" className="mt-2 text-[14px] font-semibold text-danger">
          {error}
        </p>
      )}
      <p className="mt-2 text-[14px] leading-relaxed text-meta">
        {left === 0
          ? index < 4
            ? `Tout est validé : la semaine ${INTEGRATION_LETTERS[index + 1]} s'ouvre lundi.`
            : "Tout est validé : ton intégration est terminée, bravo."
          : `Encore ${left} à valider pour ${index < 4 ? `passer à la semaine ${INTEGRATION_LETTERS[index + 1]}` : "terminer ton intégration"}.`}
      </p>
    </>
  );
}
