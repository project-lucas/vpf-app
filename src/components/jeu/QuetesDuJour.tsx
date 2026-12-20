"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { ouvrirCoffre, recupererQuetes } from "@/app/actions/jeu";
import { queteFinie, quetesBouclees, XP_QUETES, type Quete } from "@/lib/jeu/quetes";
import { successFeedback } from "@/lib/feedback";
import { CheckIcon } from "@/components/icons";
import { Illu } from "./Illu";
import { useJeu } from "./Jeu";
import { useChallenges } from "@/components/challenges/ChallengesFenetre";

/**
 * Trois quêtes par jour, un coffre par semaine. Finir ses quêtes rapporte une
 * récompense à PRENDRE (le geste compte) ; quatre jours bouclés ouvrent le
 * coffre, dont le contenu est tiré par le serveur. S'affiche dans une fenêtre,
 * ouverte par l'icône « Quêtes » du Planning.
 */
export function QuetesDuJour({
  quetes,
  recuperees,
  coffre,
  onPartir,
}: {
  quetes: Quete[];
  recuperees: boolean;
  coffre: { fait: number; cible: number; ouvert: boolean };
  /** une quête touchée emmène ailleurs : la fenêtre se ferme */
  onPartir: () => void;
}) {
  const { gagner, feter } = useJeu();
  const { ouvrir: ouvrirChallenges } = useChallenges();
  const bouton = useRef<HTMLButtonElement>(null);
  const [enCours, demarrer] = useTransition();
  const [erreur, setErreur] = useState("");
  const bouclees = quetesBouclees(quetes);
  const coffrePret = coffre.fait >= coffre.cible && !coffre.ouvert;

  const prendre = () =>
    demarrer(async () => {
      setErreur("");
      const origine = bouton.current?.getBoundingClientRect() ?? null;
      const r = await recupererQuetes();
      if (!r.ok) return setErreur(r.error);
      successFeedback();
      gagner(r.xp, "mental", origine);
    });

  const ouvrir = () =>
    demarrer(async () => {
      setErreur("");
      const r = await ouvrirCoffre();
      if (!r.ok) return setErreur(r.error);
      feter({
        illu: "coffre-ouvert",
        surtitre: "Coffre de la semaine",
        titre: "Bien joué",
        phrase: "Quatre jours de quêtes bouclés. Le prochain coffre t'attend lundi.",
        xp: r.xp,
        axe: "mental",
        bouton: "Je prends",
      });
    });

  return (
    <div className="-mt-3">
      {quetes.length === 0 ? (
        <p className="py-3 text-[14px] text-meta">
          Rien à boucler aujourd&apos;hui. Les quêtes reviennent demain.
        </p>
      ) : (
        <ul className="divide-y divide-hair">
          {quetes.map((q) => {
            const ok = queteFinie(q);
            return (
              <li key={q.key}>
                <Link
                  href={q.href}
                  onClick={(e) => {
                    onPartir();
                    // les challenges s'ouvrent par-dessus, sans changer d'écran
                    if (q.key !== "challenge") return;
                    e.preventDefault();
                    ouvrirChallenges();
                  }}
                  className="flex min-h-[58px] items-center gap-3 py-2"
                >
                  <Illu nom={q.illu} taille={40} />
                  <span className="min-w-0 flex-1">
                    <span
                      className={`block text-[15px] font-semibold leading-tight ${ok ? "text-meta line-through" : ""}`}
                    >
                      {q.titre}
                    </span>
                    {q.cible > 1 && !ok && (
                      <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-tan">
                        <span
                          className="block h-full rounded-full bg-warm transition-[width] duration-500"
                          style={{ width: `${Math.max(4, (q.fait / q.cible) * 100)}%` }}
                        />
                      </span>
                    )}
                  </span>
                  {ok ? (
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-warm text-ink">
                      <CheckIcon size={18} />
                    </span>
                  ) : (
                    <span className="ed-value text-[18px] text-meta">
                      {q.fait}/{q.cible}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {bouclees && !recuperees && (
        <button
          ref={bouton}
          type="button"
          onClick={prendre}
          disabled={enCours}
          className="ed-btn ed-btn-or mb-1.5 mt-2 w-full"
        >
          <Illu nom="cadeau" taille={28} /> {enCours ? "…" : `Prendre mes ${XP_QUETES} XP`}
        </button>
      )}

      <div className="mt-2 flex items-center gap-3 rounded-2xl bg-paper px-3 py-2.5">
        <Illu
          nom={coffre.ouvert ? "coffre-ouvert" : "coffre-ferme"}
          taille={54}
          className={coffrePret ? "jeu-coffre-pret" : ""}
        />
        <div className="min-w-0 flex-1">
          <p className="ed-value text-[18px]">Coffre de la semaine</p>
          {coffre.ouvert ? (
            <p className="mt-0.5 text-[13px] text-meta">Ouvert. Le prochain arrive lundi.</p>
          ) : coffrePret ? (
            <button
              type="button"
              onClick={ouvrir}
              disabled={enCours}
              className="ed-btn ed-btn-or mt-1.5 !px-4 !py-2 !text-[17px]"
            >
              Ouvrir
            </button>
          ) : (
            <>
              <span className="mt-1.5 flex gap-1.5" aria-hidden>
                {Array.from({ length: coffre.cible }, (_, i) => (
                  <i
                    key={i}
                    className={`block h-2 flex-1 -skew-x-[18deg] ${i < coffre.fait ? "bg-warm" : "bg-tan"}`}
                  />
                ))}
              </span>
              <p className="mt-1.5 text-[13px] text-meta">
                {coffre.fait}/{coffre.cible} jours de quêtes bouclés
              </p>
            </>
          )}
        </div>
      </div>
      {erreur && (
        <p role="alert" className="mt-2 text-[14px] font-semibold text-danger">
          {erreur}
        </p>
      )}
    </div>
  );
}
