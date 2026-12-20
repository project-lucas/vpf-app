"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { formatDateFr } from "@/lib/dates";
import type { BadgeStatus, MatchRecords } from "@/lib/gamification";
import { formatAvg, type ShootingSummary } from "@/lib/shooting-zones";
import type { EtatChallenge } from "@/lib/jeu/challenges";
import type { MatchStat } from "@/lib/types";
import { EnTete } from "@/components/editorial/primitives";
import { useChallenges } from "@/components/challenges/ChallengesFenetre";
import { challengeFait, Palmares } from "@/components/challenges/Palmares";
import { EdButton } from "@/components/editorial/forms";
import { EditorialTabs } from "@/components/editorial/EditorialTabs";
import { PlusIcon } from "@/components/icons";
import { Illu } from "@/components/jeu/Illu";
import { useFenetre } from "@/components/jeu/useFenetre";
import { FeuilleMatch } from "@/components/match/FeuilleMatch";
import { ShootingRecap } from "@/components/shooting/ShootingRecap";
import { Modal } from "@/components/ui/Modal";
import { CourbePoints } from "./CourbePoints";
import { Trophees, useFeteTrophees } from "./Trophees";

export type VueStats = "matchs" | "tirs" | "challenges" | "trophees";

/** challenges lisibles d'emblée ; au-delà, l'historique s'ouvre dans une fenêtre */
const HISTORIQUE_VISIBLE = 4;

interface Props {
  joueurId: string;
  saison: string;
  /** du plus récent au plus ancien */
  matchs: MatchStat[];
  records: MatchRecords;
  tirs: ShootingSummary | null;
  /** tous les challenges, du plus récent au plus ancien */
  challenges: EtatChallenge[];
  /** « 2026-12 » */
  mois: string;
  badges: BadgeStatus[];
  vueInitiale?: VueStats;
  /** la courbe s'ouvre sur les cinq derniers matchs (`?vue=cinq`) */
  cinqInitial?: boolean;
}

const moyenne = (l: MatchStat[], f: (m: MatchStat) => number) =>
  l.length ? l.reduce((t, m) => t + f(m), 0) / l.length : 0;

/**
 * L'onglet Stats en quatre vues, une question chacune : mes matchs, mes tirs,
 * mes challenges (le mois en cours et l'historique), mes trophées (et les
 * records de VPF). Les objectifs du coach sont sur Ma carte, l'année au profil.
 * Pas d'icônes flottantes ici : tout se trouve dans la rangée du haut.
 */
export function StatsView({
  joueurId,
  saison,
  matchs,
  records,
  tirs,
  challenges,
  mois,
  badges,
  vueInitiale = "matchs",
  cinqInitial = false,
}: Props) {
  const [vue, setVue] = useState<VueStats>(vueInitiale);
  const [cinq, setCinq] = useState(cinqInitial);
  const [choisi, setChoisi] = useState<string | null>(null);
  const { fenetre, ouvrir, fermer } = useFenetre({ trophees: "trophees" });
  useFeteTrophees(badges, joueurId);

  // le lien du profil (`#trophees`) mène à la vue, pas à une fenêtre
  useEffect(() => {
    if (fenetre !== "trophees") return;
    setVue("trophees");
    fermer();
  }, [fenetre, fermer]);

  const liste = cinq ? matchs.slice(0, 5) : matchs;
  const match = liste.find((m) => m.id === choisi) ?? liste[0];
  const pts = moyenne(liste, (m) => m.points);
  const ecart = cinq && matchs.length > 5 ? pts - moyenne(matchs, (m) => m.points) : null;
  const gagnes = badges.filter((b) => b.earned).length;

  const { ouvrir: ouvrirChallenges } = useChallenges();
  const duMois = challenges.filter((c) => c.challenge.month.slice(0, 7) === mois);
  const reussisMois = duMois.filter((c) => c.reussi).length;
  const faits = challenges.filter(challengeFait);
  const surMatchs = vue === "matchs" || vue === "tirs";

  return (
    <div>
      <EnTete
        titre={<span className="whitespace-nowrap text-[clamp(28px,8.8vw,38px)]">Mes stats</span>}
        action={
          // un bouton par vue, toujours à la même place
          vue === "trophees" ? (
            <Link href="/challenges/records" className="ed-btn ed-btn-clair !px-4 !py-3 !text-[18px] max-[350px]:!px-3 max-[350px]:!text-[15px]">
              Records VPF
            </Link>
          ) : vue === "challenges" ? (
            <EdButton variant="red" className="!px-4 !py-3 !text-[18px] max-[350px]:!px-3 max-[350px]:!text-[15px]" onClick={ouvrirChallenges}>
              Ce mois-ci
            </EdButton>
          ) : (
            matchs.length > 0 && (
              <EdButton variant="red" className="!px-4 !py-3 !text-[18px] max-[350px]:!px-3 max-[350px]:!text-[15px]" onClick={() => ouvrir("feuille")}>
                <PlusIcon size={18} /> Match
              </EdButton>
            )
          )
        }
      >
        {matchs.length > 0 ? (
          <button
            type="button"
            onClick={() => ouvrir("matchs")}
            className="-my-3 min-h-11 underline decoration-bord decoration-2 underline-offset-4"
          >
            Saison {saison} · {matchs.length} match{matchs.length > 1 ? "s" : ""}
          </button>
        ) : (
          `Saison ${saison}`
        )}
      </EnTete>

      <EditorialTabs
        className="mt-4"
        active={vue}
        onChange={(k) => setVue(k as VueStats)}
        tabs={[
          { key: "matchs", label: "Matchs" },
          { key: "tirs", label: "Tirs" },
          { key: "challenges", label: "Challenges" },
          { key: "trophees", label: "Trophées" },
        ]}
      />

      {surMatchs && matchs.length === 0 && (
        <div className="flex flex-col items-center py-6 text-center">
          <Illu nom="match" taille={140} />
          <p className="ed-display mt-4 text-[30px]">Ton premier match</p>
          <p className="mt-2 max-w-[19rem] text-[15px] leading-relaxed text-meta">
            Remplis ta feuille après le match : ta courbe, tes tirs et tes records démarrent là.
          </p>
          <EdButton variant="red" className="mt-5" onClick={() => ouvrir("feuille")}>
            Remplir ma feuille
          </EdButton>
        </div>
      )}

      {vue === "matchs" && match && (
        <>
          <dl className="mt-5 grid grid-cols-3 divide-x divide-hair">
            <Chiffre
              valeur={formatAvg(pts)}
              label="points"
              ecart={ecart !== null && Math.abs(ecart) >= 0.1 ? ecart : null}
            />
            <Chiffre valeur={formatAvg(moyenne(liste, (m) => m.threes_made))} label="à 3 points" />
            <Chiffre valeur={formatAvg(moyenne(liste, (m) => m.minutes))} label="minutes" />
          </dl>

          <div className="mt-4 flex min-h-11 items-center justify-between gap-3">
            <h2 className="ed-display text-[22px]">Mes points</h2>
            {matchs.length > 5 && <Periode cinq={cinq} onChange={setCinq} />}
          </div>
          <CourbePoints
            matchs={[...liste].reverse().map((m) => ({ id: m.id, date: m.match_date, points: m.points }))}
            moyenne={pts}
            choisi={match.id}
            onChoisir={setChoisi}
          />

          <DetailMatch
            m={match}
            dernier={match.id === matchs[0].id}
            record={records.points?.value === match.points && match.points > 0}
          />
        </>
      )}

      {vue === "tirs" && tirs && (
        <div className="mt-4">
          <ShootingRecap summary={tirs} partie="carte" />
          <EdButton variant="ghost" full className="mt-3" onClick={() => ouvrir("tirs")}>
            Voir mes moyennes
          </EdButton>
        </div>
      )}

      {vue === "challenges" && (
        <div className="mt-5">
          <button
            type="button"
            onClick={ouvrirChallenges}
            aria-haspopup="dialog"
            className="ed-nuit flex w-full items-center gap-3.5 px-4 py-3 text-left transition-transform active:translate-y-0.5"
          >
            <Illu nom="challenges" taille={56} />
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-semibold text-white/80">Ce mois-ci</span>
              <span className="ed-display mt-0.5 block text-[26px] text-white">
                {reussisMois}/{duMois.length} réussi{reussisMois > 1 ? "s" : ""}
              </span>
            </span>
            <span className="ed-value shrink-0 text-right text-[20px] text-warm">
              {duMois.reduce((t, c) => t + c.xp, 0)} XP
              <span className="mt-1 block text-[13px] font-semibold normal-case not-italic text-white/75" style={{ fontFamily: "var(--font-body)" }}>
                gagnés
              </span>
            </span>
          </button>

          <div className="mb-2 mt-5 flex items-baseline justify-between gap-3">
            <h2 className="ed-display text-[22px]">Mon historique</h2>
            {faits.length > 0 && (
              <p className="ed-value text-[18px] text-or-encre">
                {faits.filter((c) => c.reussi).length} réussi{faits.filter((c) => c.reussi).length > 1 ? "s" : ""}
              </p>
            )}
          </div>
          {faits.length === 0 ? (
            <div className="flex items-center gap-4">
              <Illu nom="medaille" taille={84} className="opacity-35 grayscale" />
              <p className="text-[15px] leading-relaxed text-meta">
                Chaque challenge tenté s&apos;inscrit ici, avec ton score et l&apos;XP gagnée.
              </p>
            </div>
          ) : (
            <>
              <Palmares etats={faits.slice(0, HISTORIQUE_VISIBLE)} />
              {faits.length > HISTORIQUE_VISIBLE && (
                <button
                  type="button"
                  onClick={() => ouvrir("historique")}
                  aria-haspopup="dialog"
                  className="mt-1 flex min-h-11 w-full items-center justify-between border-t border-hair text-left text-[15px] font-bold"
                >
                  Tout mon historique ({faits.length})
                  <ChevronRight size={20} aria-hidden className="shrink-0 text-muted" />
                </button>
              )}
            </>
          )}
        </div>
      )}

      {vue === "trophees" && (
        <div className="mt-5">
          <div className="mb-4 flex items-baseline justify-between gap-3">
            <h2 className="ed-display text-[22px]">Ma vitrine</h2>
            <p className="ed-value text-[18px] text-or-encre">
              {gagnes} sur {badges.length}
            </p>
          </div>
          <Trophees badges={badges} />
        </div>
      )}

      <FeuilleMatch open={fenetre === "feuille"} onClose={fermer} records={records} />

      {tirs && (
        <Modal open={fenetre === "tirs"} onClose={fermer} title="Mes tirs" variant="retro">
          <ShootingRecap summary={tirs} partie="chiffres" />
        </Modal>
      )}

      <Modal open={fenetre === "matchs"} onClose={fermer} title="Mes matchs" variant="retro">
        <ul className="-mt-3 divide-y divide-hair">
          {matchs.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                onClick={() => {
                  // un match plus ancien que les cinq derniers se lit sur la saison
                  setVue("matchs");
                  setCinq(false);
                  setChoisi(m.id);
                  fermer();
                }}
                className="flex min-h-[56px] w-full items-center justify-between gap-3 py-2 text-left"
              >
                <span className="min-w-0">
                  <span className="block text-[15px] font-semibold">{formatDateFr(m.match_date)}</span>
                  <span className="block text-[13px] text-meta">
                    {m.opponent_level ? `Contre une ${m.opponent_level} · ` : ""}
                    {m.minutes} min
                  </span>
                </span>
                <span className="ed-value text-[24px]">
                  {m.points}
                  <span className="ml-1 text-[15px] text-meta">pts</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Modal>

      <Modal open={fenetre === "historique"} onClose={fermer} title="Mes challenges" variant="retro">
        <Palmares etats={faits} />
      </Modal>
    </div>
  );
}

/** La courbe sur toute la saison, ou sur les cinq derniers matchs. */
function Periode({ cinq, onChange }: { cinq: boolean; onChange: (cinq: boolean) => void }) {
  return (
    <div role="group" aria-label="Période" className="-mr-2 flex shrink-0">
      {[
        { label: "Saison", valeur: false },
        { label: "5 derniers", valeur: true },
      ].map((p) => (
        <button
          key={p.label}
          type="button"
          aria-pressed={cinq === p.valeur}
          onClick={() => onChange(p.valeur)}
          className={`min-h-11 px-2 text-[14px] font-semibold underline-offset-[6px] ${
            cinq === p.valeur ? "text-ink underline decoration-2" : "text-meta"
          }`}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}

/** Une moyenne par match. `ecart` : les cinq derniers comparés à la saison. */
function Chiffre({ valeur, label, ecart = null }: { valeur: string; label: string; ecart?: number | null }) {
  return (
    <div className="flex flex-col px-3 first:pl-0 last:pr-0">
      <dt className="order-2 mt-0.5 text-[13px] leading-tight text-meta">
        <strong className="text-ink">{label}</strong> par match
      </dt>
      <dd className="ed-display order-1 flex items-baseline gap-1.5 text-[40px]">
        {valeur}
        {ecart !== null && (
          <span className={`ed-value text-[16px] ${ecart > 0 ? "text-success" : "text-meta"}`}>
            {ecart > 0 ? "+" : "−"}
            {formatAvg(Math.abs(ecart))}
            <span className="sr-only"> par rapport à la saison</span>
          </span>
        )}
      </dd>
    </div>
  );
}

function DetailMatch({ m, dernier, record }: { m: MatchStat; dernier: boolean; record: boolean }) {
  const lignes = [
    { v: m.threes_made, l: "à 3 pts" },
    { v: m.twos_inside_made + m.twos_outside_made, l: "à 2 pts" },
    { v: m.free_throws_made, l: "lancers" },
    { v: m.fouls, l: m.fouls > 1 ? "fautes" : "faute" },
  ];
  return (
    <div className="ed-nuit relative mt-2 overflow-hidden px-4 py-3.5">
      <Illu nom={record ? "badge-record-battu" : "match"} taille={84} className="absolute -right-2 -top-1.5" />
      <p className="relative pr-16 text-[13px] font-semibold text-white/80">
        {dernier ? "Dernier match" : formatDateFr(m.match_date)}
        {m.opponent_level ? ` · contre une ${m.opponent_level}` : ""}
      </p>
      <div className="relative mt-1 flex items-baseline gap-3">
        <p className="ed-display text-[42px] text-white">
          {m.points}
          <span className="ml-1.5 text-[20px] text-white/75">pts</span>
        </p>
        {record && <span className="ed-display text-[20px] text-warm">Record</span>}
        <p className="text-[13px] text-white/75">
          {m.minutes} min · {m.is_starter ? "titulaire" : "sorti du banc"}
        </p>
      </div>
      <dl className="relative mt-2 grid grid-cols-4 border-t border-white/15 pt-2">
        {lignes.map((x) => (
          <div key={x.l} className="flex items-baseline gap-1.5">
            <dd className="ed-value text-[22px]">{x.v}</dd>
            <dt className="text-[13px] text-white/75">{x.l}</dt>
          </div>
        ))}
      </dl>
    </div>
  );
}
