"use client";

import { KIND_LABELS } from "@/lib/jeu/catalogue-challenges";
import { chiffre, type EtatChallenge } from "@/lib/jeu/challenges";
import { CheckIcon } from "@/components/icons";
import { Illu } from "@/components/jeu/Illu";

const nomMois = (iso: string) =>
  new Date(`${iso.slice(0, 7)}-01T12:00:00Z`).toLocaleDateString("fr-FR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

/** Ce qu'on a fait d'un challenge : tenté ou réussi (un match joué sans
 *  atteindre la cible n'est pas une tentative). */
export const challengeFait = (e: EtatChallenge) =>
  e.meilleur !== null && (e.reussi || !e.challenge.metric);

/**
 * L'historique des challenges, mois par mois : le score, la cible, et d'où
 * l'on vient quand l'épreuve a déjà été proposée (« 31 → 38 »).
 */
export function Palmares({ etats }: { etats: EtatChallenge[] }) {
  const faits = etats.filter(challengeFait);
  const mois = [...new Set(faits.map((e) => e.challenge.month.slice(0, 7)))];
  return (
    <div className="space-y-4">
      {mois.map((m) => (
        <div key={m}>
          <h3 className="text-[14px] font-semibold text-meta first-letter:uppercase">{nomMois(m)}</h3>
          <ul className="divide-y divide-hair">
            {faits
              .filter((e) => e.challenge.month.slice(0, 7) === m)
              .map((e) => (
                <li key={e.challenge.id} className="flex items-center gap-3 py-2.5">
                  <Illu nom={e.challenge.illustration} taille={46} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-bold leading-tight">{e.challenge.title}</p>
                    <p className="mt-0.5 text-[13px] text-meta">
                      {KIND_LABELS[e.challenge.kind]} ·{" "}
                      {e.reussi ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-or-encre">
                          réussi <CheckIcon size={13} /> +{e.xp} XP
                        </span>
                      ) : (
                        `cible à ${chiffre(e.challenge.target)} · +${e.xp} XP`
                      )}
                    </p>
                  </div>
                  <p className="shrink-0 text-right">
                    <span className={`ed-display block text-[26px] ${e.reussi ? "" : "text-meta"}`}>
                      {e.ancien !== null && (
                        <span className="mr-1 text-[15px] text-meta">{chiffre(e.ancien)} →</span>
                      )}
                      {chiffre(e.meilleur!)}
                    </span>
                    <span className="text-[13px] text-meta">{e.challenge.unit}</span>
                  </p>
                </li>
              ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
