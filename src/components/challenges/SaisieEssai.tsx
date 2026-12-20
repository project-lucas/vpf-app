"use client";

import { useState, useTransition } from "react";
import { Minus, Plus } from "lucide-react";
import { noterChallenge, retirerEssai } from "@/app/actions/jeu";
import { chiffre, chronoDe, type EtatChallenge } from "@/lib/jeu/challenges";
import { AXE_CHALLENGE } from "@/lib/jeu/niveaux";
import { successFeedback } from "@/lib/feedback";
import { formatDateFr } from "@/lib/dates";
import { EdButton, EdInput } from "@/components/editorial/forms";
import { SquareIconButton } from "@/components/editorial/primitives";
import { Illu } from "@/components/jeu/Illu";
import { useJeu } from "@/components/jeu/Jeu";
import { Modal } from "@/components/ui/Modal";
import { Chrono } from "./Chrono";

/** Tenter un challenge : la consigne, le chrono s'il en faut un, le score. */
export function SaisieEssai({ etat, onFermer }: { etat: EtatChallenge; onFermer: () => void }) {
  const { challenge: c, meilleur, ancien, essais } = etat;
  const { gagner, feter } = useJeu();
  const depart = meilleur ?? ancien;
  const [score, setScore] = useState(depart !== null ? String(depart) : "");
  const [erreur, setErreur] = useState("");
  const [enCours, demarrer] = useTransition();
  const chrono = chronoDe(c);
  const valeur = Number(score.replace(",", "."));
  const pas = c.target >= 200 ? 5 : 1;
  const bouger = (d: number) =>
    setScore(chiffre(Math.min(c.max_value, Math.max(0, (Number.isFinite(valeur) ? valeur : 0) + d))));

  function enregistrer() {
    demarrer(async () => {
      setErreur("");
      if (!(valeur > 0)) return setErreur("Entre ton score avant d'enregistrer.");
      const r = await noterChallenge(c.id, valeur);
      if (!r.ok) return setErreur(r.error);
      successFeedback();
      onFermer();
      if (r.xp > 0) gagner(r.xp, AXE_CHALLENGE[c.kind], r.recordVpf || r.reussi ? null : milieu());
      if (r.recordVpf) {
        feter({
          illu: "record",
          surtitre: "Record de VPF",
          titre: `${chiffre(valeur)} ${c.unit}`,
          phrase: "Personne au centre n'a fait mieux. Ton nom est sur le tableau.",
          xp: r.xp || undefined,
          axe: AXE_CHALLENGE[c.kind],
          lignes: r.reussi ? [{ illu: "medaille", texte: "Challenge réussi" }] : undefined,
        });
      } else if (r.reussi) {
        feter({
          illu: c.illustration,
          surtitre: "Challenge réussi",
          titre: c.title,
          phrase: `${chiffre(valeur)} ${c.unit}, la cible était à ${chiffre(c.target)}.`,
          xp: r.xp,
          axe: AXE_CHALLENGE[c.kind],
          lignes: r.recordPerso ? [{ illu: "record", texte: "Ton record personnel" }] : undefined,
        });
      } else if (r.recordPerso) {
        feter({
          illu: "badge-record-battu",
          surtitre: "Record personnel",
          titre: `${chiffre(valeur)} ${c.unit}`,
          phrase: `Encore ${chiffre(Math.abs(c.target - valeur))} pour valider le challenge.`,
          xp: r.xp || undefined,
          axe: AXE_CHALLENGE[c.kind],
        });
      }
    });
  }

  const dernier = essais[essais.length - 1];
  const retirer = () =>
    demarrer(async () => {
      setErreur("");
      const r = await retirerEssai(c.id, dernier.date);
      if (!r.ok) setErreur(r.error);
      else onFermer();
    });

  return (
    <Modal open onClose={onFermer} title={c.title} variant="retro">
      <div className="-mt-1 flex items-start gap-4">
        <p className="min-w-0 flex-1 text-[15px] leading-relaxed">{c.description}</p>
        <Illu nom={c.illustration} taille={84} />
      </div>
      {c.video_url && (
        <a
          href={c.video_url}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 inline-flex min-h-11 items-center gap-2 text-[15px] font-semibold underline decoration-bord decoration-2 underline-offset-4"
        >
          <Illu nom="video" taille={28} /> Voir la démonstration
        </a>
      )}

      {chrono && (
        <div className="mt-3">
          <Chrono
            rebours={"rebours" in chrono ? chrono.rebours : undefined}
            onTemps={(s) => setScore(String(s))}
          />
        </div>
      )}

      <label htmlFor="score-essai" className="mt-5 block text-center text-[14px] font-semibold text-meta">
        Mon score ({c.unit})
      </label>
      <div className="mt-1.5 flex items-center justify-center gap-2.5">
        <SquareIconButton aria-label="Moins" onClick={() => bouger(-pas)} className="!h-14 !w-14 shrink-0">
          <Minus size={22} />
        </SquareIconButton>
        <EdInput
          id="score-essai"
          inputMode="decimal"
          autoComplete="off"
          value={score}
          placeholder="0"
          onChange={(e) => setScore(e.target.value.replace(/[^\d.,]/g, "").slice(0, 7))}
          className="ed-display !h-[76px] min-w-0 !w-[132px] !shrink text-center !text-[46px]"
        />
        <SquareIconButton aria-label="Plus" onClick={() => bouger(pas)} className="!h-14 !w-14 shrink-0">
          <Plus size={22} />
        </SquareIconButton>
      </div>
      <p className="mt-2 text-center text-[14px] text-meta">
        Cible : {chiffre(c.target)} {c.unit}
        {meilleur !== null && ` · ton meilleur : ${chiffre(meilleur)}`}
      </p>

      {erreur && (
        <p role="alert" className="mt-3 text-center text-[14px] font-semibold text-danger">
          {erreur}
        </p>
      )}
      <EdButton variant="red" full className="mt-4" onClick={enregistrer} disabled={enCours}>
        {enCours ? "Enregistrement…" : "Enregistrer mon score"}
      </EdButton>
      {dernier && (
        <button
          type="button"
          onClick={retirer}
          disabled={enCours}
          className="mt-1 min-h-11 w-full text-[14px] text-meta underline decoration-bord decoration-2 underline-offset-4"
        >
          Une erreur ? Retirer {chiffre(dernier.value)} du {formatDateFr(dernier.date)}
        </button>
      )}
    </Modal>
  );
}

const milieu = () => new DOMRect(window.innerWidth / 2, window.innerHeight / 2, 0, 0);
