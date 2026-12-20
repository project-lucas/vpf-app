"use client";

import { useState, useTransition } from "react";
import { validateIntegrationTask } from "@/app/actions/integration";
import { CheckIcon } from "@/components/icons";
import { Overline } from "@/components/editorial/primitives";
import { successFeedback } from "@/lib/feedback";
import {
  INTEGRATION_ITEMS,
  INTEGRATION_LETTERS,
  INTEGRATION_WEEKS,
  integrationProgress,
  itemDone,
  type IntegrationItem,
  type IntegrationRow,
} from "@/lib/integration";

/**
 * « Mon intégration » sur l'accueil du joueur : la liste des tâches de sa
 * semaine (A à E), posée d'office. Les habitudes se valident d'un geste (une
 * case par session), le bilan, la feuille de match et la visio se valident
 * seuls. Tout valider ouvre la semaine suivante.
 */
export function IntegrationCard({ row }: { row: IntegrationRow }) {
  const progress = integrationProgress(row);
  // ce que le joueur vient de toucher, appliqué tout de suite (clé → nombre de sessions validées)
  const [local, setLocal] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  if (!row.start || progress.finished || progress.currentIndex < 0) return null;
  const index = progress.currentIndex;
  const letter = INTEGRATION_LETTERS[index];
  const step = row.weeks[index];

  const dots = (
    <div className="flex items-center gap-1.5" aria-label={`Semaine ${letter} sur E`}>
      {row.weeks.map((w, i) => (
        <span
          key={INTEGRATION_LETTERS[i]}
          className={`flex h-6 w-6 items-center justify-center rounded-sm border-2 text-[11px] font-bold ${
            w.phase === "done"
              ? "border-ink bg-ink text-paper"
              : i === index
                ? "border-orange text-orange"
                : "border-ink/25 text-ink/35"
          }`}
        >
          {w.phase === "done" ? <CheckIcon size={12} /> : INTEGRATION_LETTERS[i]}
        </span>
      ))}
    </div>
  );

  if (step.phase === "upcoming") {
    return (
      <div className="mt-5 rounded-md border-2 border-ink bg-tan/50 px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <Overline>Mon intégration</Overline>
          {dots}
        </div>
        <p className="mt-2 text-sm leading-relaxed text-ink">
          {index === 0
            ? "Ta semaine A démarre lundi."
            : `Semaine ${INTEGRATION_LETTERS[index - 1]} validée, bravo. La semaine ${letter} (${INTEGRATION_WEEKS[index].title.toLowerCase()}) démarre lundi.`}
        </p>
      </div>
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

  return (
    <div className="mt-5">
      <div className="mb-2 flex items-end justify-between gap-3">
        <Overline>
          Mon intégration · Semaine {letter}
        </Overline>
        {dots}
      </div>
      <div className="rounded-md border-2 border-ink bg-tan/50">
        <ul>
          {step.items.map((it, n) => {
            const info = INTEGRATION_ITEMS[it.key];
            const done = doneOf(it);
            const count = Math.min(it.need, countOf(it));
            return (
              <li
                key={it.key}
                className={`flex items-center gap-3 px-3 py-2.5 ${n > 0 ? "border-t border-ink/15" : ""}`}
              >
                <span className="min-w-0 flex-1">
                  <span className={`ed-value block text-base leading-tight ${done ? "text-muted line-through" : "text-ink"}`}>
                    {info.task}
                  </span>
                  <span className="ed-meta mt-0.5 block text-[9px] leading-snug text-meta">
                    {done && it.note ? it.note : info.hint}
                  </span>
                </span>
                {info.self && it.manual !== "done" ? (
                  <span className="flex shrink-0 items-center gap-1.5">
                    {Array.from({ length: it.need }, (_, k) => {
                      const filled = k < count;
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => tap(it, filled)}
                          aria-pressed={filled}
                          aria-label={`${info.task}${it.need > 1 ? `, session ${k + 1}` : ""} : ${filled ? "validée" : "valider"}`}
                          className={`flex h-10 w-10 items-center justify-center rounded-md border-2 transition-colors ${
                            filled ? "border-ink bg-ink text-paper" : "border-ink bg-paper text-ink/30 hover:bg-tan"
                          }`}
                        >
                          {filled ? <CheckIcon size={18} /> : it.need > 1 ? <span className="ed-value text-sm">{k + 1}</span> : null}
                        </button>
                      );
                    })}
                  </span>
                ) : (
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md border-2 ${
                      done ? "border-ink bg-ink text-paper" : "border-dashed border-ink/35 text-ink/35"
                    }`}
                    title={done ? "Validé" : "Se valide tout seul"}
                  >
                    {done ? <CheckIcon size={18} /> : <span className="ed-meta text-[8px]">AUTO</span>}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </div>
      {error && <p className="mt-2 text-[12px] font-semibold text-[#b91c1c]">{error}</p>}
      <p className="ed-meta mt-2 text-[11px] leading-relaxed text-meta">
        {left === 0
          ? index < 4
            ? `Tout est validé : la semaine ${INTEGRATION_LETTERS[index + 1]} s'ouvre lundi.`
            : "Tout est validé : ton intégration est terminée, bravo."
          : `Encore ${left} à valider pour ${index < 4 ? `passer à la semaine ${INTEGRATION_LETTERS[index + 1]}` : "terminer ton intégration"}.`}
      </p>
    </div>
  );
}
