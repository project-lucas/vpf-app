"use client";

import { useState } from "react";
import Link from "next/link";
import { KIND_LABELS } from "@/lib/jeu/catalogue-challenges";
import { chiffre, type EtatChallenge } from "@/lib/jeu/challenges";
import type { Participation } from "@/lib/jeu/records";
import type { MatchRecords } from "@/lib/gamification";
import { Barre, EnTete } from "@/components/editorial/primitives";
import { EdButton } from "@/components/editorial/forms";
import { CheckIcon } from "@/components/icons";
import { Illu } from "@/components/jeu/Illu";
import { FeuilleMatch } from "@/components/match/FeuilleMatch";
import { SaisieEssai } from "./SaisieEssai";

const ORDRE = ["physique", "technique", "match", "libre"];

/** Les quatre challenges du mois : un score à battre, et de l'XP à prendre. */
export function ChallengesView({
  mois,
  joursRestants,
  challenges,
  participation,
  recordsMatch,
}: {
  /** « décembre » */
  mois: string;
  joursRestants: number;
  challenges: EtatChallenge[];
  participation: Record<string, Participation>;
  recordsMatch: MatchRecords;
}) {
  const [essai, setEssai] = useState<EtatChallenge | null>(null);
  const [feuille, setFeuille] = useState(false);
  const liste = [...challenges].sort(
    (a, b) => ORDRE.indexOf(a.challenge.kind) - ORDRE.indexOf(b.challenge.kind)
  );
  const reussis = liste.filter((c) => c.reussi).length;
  const gagne = liste.reduce((t, c) => t + c.xp, 0);
  const enJeu = liste.reduce((t, c) => t + c.challenge.xp, 0);

  return (
    <div>
      <EnTete titre={`Challenges ${/^[aeiouâéèo]/i.test(mois) ? "d'" : "de "}${mois}`}>
        {joursRestants > 1
          ? `Encore ${joursRestants} jours pour les réussir`
          : "C'est le dernier jour du mois"}
      </EnTete>

      {liste.length === 0 ? (
        <div className="flex flex-col items-center py-12 text-center">
          <Illu nom="challenges" taille={150} />
          <p className="ed-display mt-5 text-[28px]">Ça se prépare</p>
          <p className="mt-2 max-w-[18rem] text-[15px] leading-relaxed text-meta">
            Les quatre challenges du mois arrivent bientôt : un physique, un technique, un en match et
            un hors terrain.
          </p>
        </div>
      ) : (
        <>
          <div className="mt-5 flex items-center gap-4">
            <Illu nom={reussis === liste.length ? "trophee" : "challenges"} taille={72} />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-3">
                <p className="ed-value text-[22px]">
                  {reussis}/{liste.length} réussi{reussis > 1 ? "s" : ""}
                </p>
                <p className="ed-value text-[18px] text-or-encre">
                  {gagne}/{enJeu} XP
                </p>
              </div>
              <Barre className="mt-2" valeur={gagne} max={enJeu} hauteur={12} label="XP des challenges du mois" />
            </div>
          </div>

          <ul className="mt-6 space-y-4">
            {liste.map((e) => (
              <CarteChallenge
                key={e.challenge.id}
                e={e}
                participation={participation[e.challenge.id]}
                onTenter={() => (e.challenge.metric ? setFeuille(true) : setEssai(e))}
              />
            ))}
          </ul>
        </>
      )}

      <div className="mt-6 divide-y divide-hair">
        <Renvoi href="/challenges/records" illu="record" titre="Records de VPF" sous="Qui tient quoi au centre" />
        <Renvoi href="/parametres#palmares" illu="medaille" titre="Mon palmarès" sous="Tous mes challenges, mois par mois" />
      </div>

      {essai && <SaisieEssai key={essai.challenge.id} etat={essai} onFermer={() => setEssai(null)} />}
      <FeuilleMatch open={feuille} onClose={() => setFeuille(false)} records={recordsMatch} />
    </div>
  );
}

function CarteChallenge({
  e,
  participation,
  onTenter,
}: {
  e: EtatChallenge;
  participation?: Participation;
  onTenter: () => void;
}) {
  const { challenge: c, meilleur, reussi, ancien } = e;
  return (
    <li className="ed-carte relative overflow-hidden px-5 pb-5 pt-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-semibold text-meta">{KIND_LABELS[c.kind]}</p>
          <h2 className="ed-display mt-1.5 text-[27px]">{c.title}</h2>
        </div>
        <Illu nom={c.illustration} taille={92} className="-mr-1.5 -mt-1" />
      </div>
      <p className="mt-2 text-[15px] leading-relaxed text-meta">{c.description}</p>

      <div className="mt-4 flex items-end justify-between gap-3">
        <p className="text-[14px] text-meta">
          {meilleur === null ? "Cible" : "Mon meilleur"}
          <span className="ed-display mt-1 block text-[34px] text-ink">
            {chiffre(meilleur ?? c.target)}
            <span className="ml-1.5 text-[18px] text-meta">
              {meilleur !== null && `/ ${chiffre(c.target)} `}
              {c.unit}
            </span>
          </span>
        </p>
        <p className="ed-value shrink-0 text-right text-[22px] text-or-encre">
          +{c.xp} XP
          {reussi && <span className="block text-[13px] font-semibold normal-case not-italic text-meta" style={{ fontFamily: "var(--font-body)" }}>gagnés</span>}
        </p>
      </div>
      {meilleur !== null && c.higher_is_better && (
        <Barre
          className="mt-2"
          valeur={meilleur}
          max={c.target}
          couleur={reussi ? "var(--color-warm)" : "var(--color-ink)"}
          hauteur={12}
          label={c.title}
        />
      )}

      {reussi ? (
        <div className="mt-4 flex items-center justify-between gap-3">
          <p className="ed-value flex items-center gap-2 text-[20px] text-or-encre">
            <CheckIcon size={20} /> Réussi
          </p>
          <button
            type="button"
            onClick={onTenter}
            className="min-h-11 text-[15px] font-semibold underline decoration-bord decoration-2 underline-offset-4"
          >
            {c.metric ? "Nouvelle feuille" : "Faire encore mieux"}
          </button>
        </div>
      ) : (
        <EdButton variant={meilleur === null ? "red" : "navy"} full className="mt-4" onClick={onTenter}>
          {c.metric ? "Remplir ma feuille" : meilleur === null ? "Je le tente" : "Nouvel essai"}
        </EdButton>
      )}

      {(ancien !== null || (participation && participation.participants > 0)) && (
        <p className="mt-3 text-[14px] text-meta">
          {ancien !== null && `La dernière fois : ${chiffre(ancien)} ${c.unit}. `}
          {participation &&
            participation.participants > 0 &&
            `${participation.participants} joueur${participation.participants > 1 ? "s l'ont" : " l'a"} tenté, ${participation.reussites} réussi${participation.reussites > 1 ? "s" : ""}.`}
        </p>
      )}
    </li>
  );
}

function Renvoi({ href, illu, titre, sous }: { href: string; illu: string; titre: string; sous: string }) {
  return (
    <Link href={href} className="flex min-h-[76px] items-center gap-4 py-2.5 transition-transform active:scale-[.985]">
      <Illu nom={illu} taille={52} />
      <span>
        <span className="ed-display block text-[22px]">{titre}</span>
        <span className="mt-0.5 block text-[14px] text-meta">{sous}</span>
      </span>
    </Link>
  );
}
