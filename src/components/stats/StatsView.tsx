"use client";

import { useState } from "react";
import { formatDateFr } from "@/lib/dates";
import type { BadgeStatus, MatchRecords } from "@/lib/gamification";
import { formatAvg, type ShootingSummary } from "@/lib/shooting-zones";
import type { SemaineXp, SuiviActivite } from "@/lib/jeu/stats";
import type { MatchStat, PlayerGoal } from "@/lib/types";
import { Barre, EnTete } from "@/components/editorial/primitives";
import { EdButton } from "@/components/editorial/forms";
import { EditorialTabs } from "@/components/editorial/EditorialTabs";
import { PlusIcon } from "@/components/icons";
import { IconesFlottantes, type IconeFlottante } from "@/components/jeu/IconesFlottantes";
import { Illu } from "@/components/jeu/Illu";
import { useFenetre } from "@/components/jeu/useFenetre";
import { FeuilleMatch } from "@/components/match/FeuilleMatch";
import { ShootingRecap } from "@/components/shooting/ShootingRecap";
import { Modal } from "@/components/ui/Modal";
import { ActivityTrackerCard } from "./ActivityTrackerCard";
import { CourbePoints } from "./CourbePoints";
import { Trophees, useFeteTrophees } from "./Trophees";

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

/**
 * L'onglet Stats sur un écran : les trois chiffres, la courbe, le match choisi.
 * Le reste (trophées, travail, objectifs, records, année) s'ouvre par les
 * icônes flottantes.
 */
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
  const [choisi, setChoisi] = useState<string | null>(null);
  const { fenetre, ouvrir, fermer } = useFenetre({ trophees: "trophees" });
  useFeteTrophees(badges, joueurId);

  const liste = vue === "cinq" ? matchs.slice(0, 5) : matchs;
  const match = liste.find((m) => m.id === choisi) ?? liste[0];
  const pts = moyenne(liste, (m) => m.points);
  const ecart = vue === "cinq" && matchs.length > 5 ? pts - moyenne(matchs, (m) => m.points) : null;
  const gagnes = badges.filter((b) => b.earned).length;

  const icones: IconeFlottante[] = [
    { cle: "trophees", illu: "trophee", label: "Trophées", aide: `${gagnes} sur ${badges.length}` },
    { cle: "travail", illu: "xp", label: "Travail", aide: "mon XP semaine par semaine" },
  ];
  if (objectifs.length > 0) icones.push({ cle: "objectifs", illu: "objectif", label: "Objectifs" });
  icones.push({ cle: "records", illu: "record", label: "Records", href: "/challenges/records" });
  if (activites.length > 0) icones.push({ cle: "annee", illu: "regularite", label: "Année" });

  return (
    <div>
      <EnTete
        titre={<span className="whitespace-nowrap text-[clamp(28px,8.8vw,38px)]">Mes stats</span>}
        action={
          matchs.length > 0 && (
            <EdButton variant="red" className="!px-4 !py-3 !text-[18px]" onClick={() => ouvrir("feuille")}>
              <PlusIcon size={18} /> Match
            </EdButton>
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

      {matchs.length === 0 ? (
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
      ) : (
        <>
          <EditorialTabs
            className="mt-4"
            active={vue}
            onChange={(k) => setVue(k as Vue)}
            tabs={[
              { key: "saison", label: "Saison" },
              { key: "cinq", label: "5 derniers" },
              { key: "tirs", label: "Tirs" },
            ]}
          />

          {vue === "tirs" && tirs ? (
            <div className="mt-4">
              <ShootingRecap summary={tirs} partie="carte" />
              <EdButton variant="ghost" full className="mt-3" onClick={() => ouvrir("tirs")}>
                Voir mes moyennes
              </EdButton>
            </div>
          ) : (
            <>
              <dl className="mt-4 grid grid-cols-3 divide-x divide-hair">
                <Chiffre
                  valeur={formatAvg(pts)}
                  label="points"
                  ecart={ecart !== null && Math.abs(ecart) >= 0.1 ? ecart : null}
                />
                <Chiffre valeur={formatAvg(moyenne(liste, (m) => m.threes_made))} label="à 3 points" />
                <Chiffre valeur={formatAvg(moyenne(liste, (m) => m.minutes))} label="minutes" />
              </dl>

              <div className="mt-1">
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
            </>
          )}
        </>
      )}

      <IconesFlottantes icones={icones} onOuvrir={ouvrir} />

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
                  if (vue !== "saison") setVue("saison");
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

      <Modal
        open={fenetre === "trophees"}
        onClose={fermer}
        title={`Mes trophées ${gagnes}/${badges.length}`}
        variant="retro"
      >
        <Trophees badges={badges} />
      </Modal>

      <Modal open={fenetre === "travail"} onClose={fermer} title="Mon travail" variant="retro">
        <p className="-mt-2 text-[14px] text-meta">Ton XP, semaine par semaine.</p>
        <XpParSemaine semaines={xpSemaines} />
        {semaine.prevus > 0 && (
          <div className="mt-5">
            <p className="mb-2 text-[15px] font-semibold">
              Cette semaine : {semaine.faits} action{semaine.faits > 1 ? "s" : ""} sur {semaine.prevus}
            </p>
            <Barre valeur={semaine.faits} max={semaine.prevus} hauteur={12} label="Semaine en cours" />
            <p className="mt-2 text-[13px] text-meta">
              {Math.round((semaine.faits / semaine.prevus) * 100)} % de ta semaine type
              {semaine.avant !== null && `, ${semaine.avant} % la semaine dernière`}
            </p>
          </div>
        )}
      </Modal>

      <Modal open={fenetre === "objectifs"} onClose={fermer} title="Mes objectifs" variant="retro">
        <p className="-mt-2 text-[14px] text-meta">Fixés par ton coach.</p>
        <ul className="mt-4 space-y-4">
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
      </Modal>

      <Modal open={fenetre === "annee"} onClose={fermer} title="Mon année" variant="retro">
        <div className="-mt-3 divide-y divide-hair">
          {activites.map((s) => (
            <ActivityTrackerCard key={s.cle} suivi={s} today={today} />
          ))}
        </div>
      </Modal>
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
