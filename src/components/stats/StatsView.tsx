"use client";

import { useState } from "react";
import Link from "next/link";
import { formatDateFr } from "@/lib/dates";
import type { BadgeStatus, MatchRecords } from "@/lib/gamification";
import { formatAvg, type ShootingSummary } from "@/lib/shooting-zones";
import type { SemaineXp, SuiviActivite } from "@/lib/jeu/stats";
import type { MatchStat, PlayerGoal } from "@/lib/types";
import { Barre, EnTete, SectionHead } from "@/components/editorial/primitives";
import { EdButton } from "@/components/editorial/forms";
import { EditorialTabs } from "@/components/editorial/EditorialTabs";
import { PlusIcon } from "@/components/icons";
import { Illu } from "@/components/jeu/Illu";
import { FeuilleMatch } from "@/components/match/FeuilleMatch";
import { ShootingRecap } from "@/components/shooting/ShootingRecap";
import { ActivityTrackerCard } from "./ActivityTrackerCard";
import { CourbePoints } from "./CourbePoints";
import { Trophees } from "./Trophees";

type Vue = "saison" | "cinq" | "tirs";

interface Props {
  joueurId: string;
  saison: string;
  today: string;
  /** du plus récent au plus ancien */
  matchs: MatchStat[];
  records: MatchRecords;
  tirs: ShootingSummary | null;
  semaine: { faits: number; prevus: number; avant: number | null };
  xpSemaines: SemaineXp[];
  objectifs: PlayerGoal[];
  badges: BadgeStatus[];
  activites: SuiviActivite[];
  vueInitiale?: Vue;
}

const moyenne = (l: MatchStat[], f: (m: MatchStat) => number) =>
  l.length ? l.reduce((t, m) => t + f(m), 0) / l.length : 0;

/** L'onglet Stats : les matchs d'abord, puis le travail, puis la vitrine. */
export function StatsView({
  joueurId,
  saison,
  today,
  matchs,
  records,
  tirs,
  semaine,
  xpSemaines,
  objectifs,
  badges,
  activites,
  vueInitiale = "saison",
}: Props) {
  const [vue, setVue] = useState<Vue>(vueInitiale);
  const [feuille, setFeuille] = useState(false);
  const [choisi, setChoisi] = useState<string | null>(null);
  const [tout, setTout] = useState(false);

  const liste = vue === "cinq" ? matchs.slice(0, 5) : matchs;
  const match = liste.find((m) => m.id === choisi) ?? liste[0];
  const pts = moyenne(liste, (m) => m.points);
  const ecart = vue === "cinq" && matchs.length > 5 ? pts - moyenne(matchs, (m) => m.points) : null;

  return (
    <div className="space-y-9">
      <div>
        <EnTete
          titre="Mes stats"
          action={
            matchs.length > 0 && (
              <EdButton variant="red" className="!px-4 !py-3 !text-[18px]" onClick={() => setFeuille(true)}>
                <PlusIcon size={18} /> Match
              </EdButton>
            )
          }
        >
          Saison {saison}
          {matchs.length > 0 && ` · ${matchs.length} match${matchs.length > 1 ? "s" : ""}`}
        </EnTete>

        {matchs.length === 0 ? (
          <div className="flex flex-col items-center py-6 text-center">
            <Illu nom="match" taille={140} />
            <p className="ed-display mt-4 text-[30px]">Ton premier match</p>
            <p className="mt-2 max-w-[19rem] text-[15px] leading-relaxed text-meta">
              Remplis ta feuille après le match : ta courbe, tes tirs et tes records démarrent là.
            </p>
            <EdButton variant="red" className="mt-5" onClick={() => setFeuille(true)}>
              Remplir ma feuille
            </EdButton>
          </div>
        ) : (
          <>
            <EditorialTabs
              className="mt-5"
              active={vue}
              onChange={(k) => setVue(k as Vue)}
              tabs={[
                { key: "saison", label: "Saison" },
                { key: "cinq", label: "5 derniers" },
                { key: "tirs", label: "Tirs" },
              ]}
            />

            {vue === "tirs" && tirs ? (
              <div className="mt-5">
                <ShootingRecap summary={tirs} />
              </div>
            ) : (
              <>
                <dl className="mt-5 grid grid-cols-3 divide-x divide-hair">
                  <Chiffre
                    valeur={formatAvg(pts)}
                    label="points"
                    detail={
                      ecart !== null && Math.abs(ecart) >= 0.1
                        ? `${ecart > 0 ? "+" : "−"}${formatAvg(Math.abs(ecart))} / saison`
                        : "par match"
                    }
                    ton={ecart !== null && ecart >= 0.1 ? "haut" : undefined}
                  />
                  <Chiffre
                    valeur={formatAvg(moyenne(liste, (m) => m.threes_made))}
                    label="à 3 points"
                    detail="par match"
                  />
                  <Chiffre
                    valeur={formatAvg(moyenne(liste, (m) => m.minutes))}
                    label="minutes"
                    detail="par match"
                  />
                </dl>

                <div className="mt-5">
                  <CourbePoints
                    matchs={[...liste].reverse().map((m) => ({ id: m.id, date: m.match_date, points: m.points }))}
                    moyenne={pts}
                    choisi={match.id}
                    onChoisir={setChoisi}
                  />
                </div>

                <DetailMatch
                  m={match}
                  dernier={match.id === matchs[0].id}
                  record={records.points?.value === match.points && match.points > 0}
                />

                {liste.length > 1 && (
                  <>
                    <ul className="mt-2 divide-y divide-hair">
                      {(tout ? liste : liste.slice(0, 3)).map((m) => (
                        <li key={m.id}>
                          <button
                            type="button"
                            onClick={() => setChoisi(m.id)}
                            aria-pressed={m.id === match.id}
                            className="flex min-h-[56px] w-full items-center justify-between gap-3 py-2 text-left"
                          >
                            <span className="min-w-0">
                              <span className="block text-[15px] font-semibold">
                                {formatDateFr(m.match_date)}
                              </span>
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
                    {liste.length > 3 && (
                      <button
                        type="button"
                        onClick={() => setTout((t) => !t)}
                        className="min-h-11 text-[14px] font-semibold text-meta underline decoration-bord decoration-2 underline-offset-4"
                      >
                        {tout ? "Réduire" : `Voir mes ${liste.length} matchs`}
                      </button>
                    )}
                  </>
                )}
              </>
            )}
          </>
        )}
      </div>

      <section>
        <SectionHead droite={semaine.prevus > 0 ? `${semaine.faits}/${semaine.prevus} cette semaine` : undefined}>
          Mon travail
        </SectionHead>
        <XpParSemaine semaines={xpSemaines} />
        {semaine.prevus > 0 && (
          <div className="mt-4">
            <Barre valeur={semaine.faits} max={semaine.prevus} hauteur={12} label="Semaine en cours" />
            <p className="mt-2 text-[13px] text-meta">
              {Math.round((semaine.faits / semaine.prevus) * 100)} % de ta semaine type
              {semaine.avant !== null && `, ${semaine.avant} % la semaine dernière`}
            </p>
          </div>
        )}
      </section>

      {objectifs.length > 0 && (
        <section>
          <SectionHead droite="fixés par ton coach">Mes objectifs</SectionHead>
          <ul className="mt-3 space-y-4">
            {objectifs.map((g) => {
              const atteint = g.achieved_at !== null || g.current_value >= g.target_value;
              return (
                <li key={g.id} className="flex items-center gap-3">
                  <Illu nom={atteint ? "medaille" : "objectif"} taille={46} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="text-[15px] font-semibold leading-tight">{g.title}</p>
                      <p className="ed-value shrink-0 text-[18px]">
                        {g.current_value}/{g.target_value}
                        {g.unit && <span className="ml-1 text-meta">{g.unit}</span>}
                      </p>
                    </div>
                    <Barre
                      className="mt-2"
                      valeur={g.current_value}
                      max={g.target_value}
                      couleur={atteint ? "var(--color-warm)" : "var(--color-ink)"}
                      label={g.title}
                    />
                    {g.deadline && !atteint && (
                      <p className="mt-1 text-[13px] text-meta">Avant le {formatDateFr(g.deadline)}</p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <Trophees badges={badges} joueurId={joueurId} />

      <Link href="/challenges/records" className="ed-nuit flex items-center gap-4 px-5 py-4">
        <Illu nom="record" taille={76} />
        <span className="min-w-0 flex-1">
          <span className="ed-display block text-[26px] text-white">Les records VPF</span>
          <span className="mt-1 block text-[14px] text-white/80">
            Tes meilleures marques, et celles à aller chercher.
          </span>
        </span>
      </Link>

      {activites.length > 0 && (
        <details className="group">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between">
            <h2 className="ed-display text-[22px]">Mon année, jour par jour</h2>
            <span className="text-[14px] font-semibold text-meta underline decoration-bord decoration-2 underline-offset-4 group-open:hidden">
              Voir
            </span>
          </summary>
          <div className="divide-y divide-hair">
            {activites.map((s) => (
              <ActivityTrackerCard key={s.cle} suivi={s} today={today} />
            ))}
          </div>
        </details>
      )}

      <FeuilleMatch open={feuille} onClose={() => setFeuille(false)} records={records} />
    </div>
  );
}

function Chiffre({
  valeur,
  label,
  detail,
  ton,
}: {
  valeur: string;
  label: string;
  detail: string;
  ton?: "haut";
}) {
  return (
    <div className="flex flex-col px-3 first:pl-0 last:pr-0">
      <dt className="order-2 mt-1 text-[14px] font-semibold">{label}</dt>
      <dd className="ed-display order-1 text-[44px]">{valeur}</dd>
      <dd className={`order-3 text-[13px] ${ton === "haut" ? "font-semibold text-[#2a7536]" : "text-meta"}`}>
        {detail}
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
    <div className="ed-nuit relative mt-4 overflow-hidden px-5 py-4">
      <Illu nom={record ? "badge-record-battu" : "match"} taille={112} className="absolute -right-3 -top-2" />
      <p className="relative text-[14px] font-semibold text-white/80">
        {dernier ? "Dernier match" : formatDateFr(m.match_date)}
        {m.opponent_level ? ` · contre une ${m.opponent_level}` : ""}
      </p>
      <p className="ed-display relative mt-1.5 text-[54px] text-white">
        {m.points}
        <span className="ml-1.5 text-[24px] text-white/75">pts</span>
        {record && <span className="ml-3 text-[22px] text-warm">Record</span>}
      </p>
      <p className="relative text-[14px] text-white/75">
        {m.minutes} min · {m.is_starter ? "titulaire" : "sorti du banc"}
      </p>
      <dl className="relative mt-3 grid grid-cols-4 border-t border-white/15 pt-3">
        {lignes.map((x) => (
          <div key={x.l} className="flex flex-col">
            <dd className="ed-value text-[24px]">{x.v}</dd>
            <dt className="mt-0.5 text-[13px] text-white/75">{x.l}</dt>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Une barre par semaine : celle en cours est en or, elle se remplit encore. */
function XpParSemaine({ semaines }: { semaines: SemaineXp[] }) {
  const max = Math.max(60, ...semaines.map((s) => s.xp));
  return (
    <ol className="mt-4 grid h-[136px] grid-cols-7 items-end gap-2">
      {semaines.map((s, i) => {
        const courante = i === semaines.length - 1;
        return (
          <li key={s.lundi} className="flex h-full flex-col items-center justify-end">
            <span className={`ed-value text-[16px] ${courante ? "text-or-encre" : "text-meta"}`}>{s.xp}</span>
            <span
              aria-hidden
              className={`mt-1 block w-full rounded-t-lg ${courante ? "bg-warm" : "bg-ink"}`}
              style={{ height: Math.max(3, (s.xp / max) * 84) }}
            />
            <span className="mt-1.5 whitespace-nowrap text-[12px] text-meta">
              {courante ? "en cours" : `${s.lundi.slice(8)}/${s.lundi.slice(5, 7)}`}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
