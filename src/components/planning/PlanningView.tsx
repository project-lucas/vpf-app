"use client";

import { useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { checkEvent } from "@/app/actions/planning";
import {
  dayCompleteFeedback,
  perfectWeekFeedback,
  successFeedback,
  tapFeedback,
} from "@/lib/feedback";
import { eventLabel, formatDuration, WEEKDAY_LABELS, WEEKDAY_LABELS_SHORT } from "@/lib/constants";
import { addDays, formatTime, parisNow, timeToMinutes } from "@/lib/dates";
import { isMissionDay } from "@/lib/hygiene";
import { XP_VALUES, type MatchRecords } from "@/lib/gamification";
import { AXE, AXE_EVENEMENT, illuEvenement } from "@/lib/jeu/axes";
import { queteFinie, quetesBouclees, type Quete } from "@/lib/jeu/quetes";
import { CheckIcon } from "@/components/icons";
import { EnTete } from "@/components/editorial/primitives";
import { EdButton } from "@/components/editorial/forms";
import { FeuilleMatch } from "@/components/match/FeuilleMatch";
import { HygieneForm } from "@/components/hygiene/HygieneForm";
import { IconesFlottantes, type IconeFlottante } from "@/components/jeu/IconesFlottantes";
import { Illu } from "@/components/jeu/Illu";
import { useJeu } from "@/components/jeu/Jeu";
import { QuetesDuJour } from "@/components/jeu/QuetesDuJour";
import { useFenetre } from "@/components/jeu/useFenetre";
import { Modal } from "@/components/ui/Modal";
import { DisciplineCalendar, type DayOutcome } from "./DisciplineCalendar";
import { EventDetailModal } from "./EventDetailModal";
import { LigneAction } from "./LigneAction";
import { PlanningEditor } from "./PlanningEditor";
import { ReviewModal, type WeeklyReviewState } from "./ReviewModal";
import type { CompletionStatus, EventCompletion, HygieneLog, PlannedEvent } from "@/lib/types";

/** La mission d'hygiène et le bilan se signalent à partir de 18 h. */
const SOIR = 18 * 60;

interface Props {
  playerId: string;
  events: PlannedEvent[];
  completions: EventCompletion[];
  /** historique complet des journées pointées (calendrier de discipline) */
  dayHistory: Record<string, DayOutcome>;
  today: string;
  weekStart: string;
  todayWeekday: number;
  nowMinutes: number;
  /** Focus de la semaine : consigne du coach, sinon axe du bilan du joueur */
  focus: { text: string; source: "coach" | "player" } | null;
  /** ce que le coach a répondu au dernier bilan */
  reponseCoach: { texte: string; titre: string } | null;
  match: { records: MatchRecords; rempli: boolean };
  /** week-end sans bilan ni feuille de match : les deux icônes se signalent */
  rappelWeekend: boolean;
  /** série atteinte en bouclant aujourd'hui (série jusqu'à hier + 1) */
  streakOnComplete: number;
  /**
   * Mission journalière d'hygiène de vie — offre formation uniquement, `null`
   * en offre perf (src/lib/offers.ts). `log` = saisie du jour si elle existe,
   * `notedDates` = tous les jours déjà notés depuis l'ouverture de la mission
   * (chacun compte comme une tâche accomplie dans le % de sa journée).
   */
  hygieneMission: { dateLabel: string; log: HygieneLog | null; notedDates: string[] } | null;
  /**
   * Bilan de la semaine en cours : rendez-vous FIXE du dimanche 18 h, toutes
   * offres confondues — affiché dans la journée du dimanche, non supprimable.
   */
  weeklyReview: WeeklyReviewState;
  /** `null` tant que la migration 0057 n'est pas passée */
  jeu: {
    quetes: Quete[];
    recuperees: boolean;
    coffre: { fait: number; cible: number; ouvert: boolean };
  } | null;
  /** posé juste sous l'en-tête (absence, parcours d'intégration) */
  avant?: React.ReactNode;
}

/**
 * L'écran du jour. On arrive sur « Aujourd'hui » : l'action du moment et le
 * reste de la journée, ce qui est déjà fait replié. La semaine est dans la
 * bande du haut, un tap ouvre un autre jour. Tout le reste (quêtes, feuille de
 * match, bilan, focus, semaine type) est dans les icônes flottantes. Les
 * séances du programme vivent dans l'onglet Programme, pas ici.
 */
export function PlanningView({
  playerId,
  events,
  completions,
  dayHistory,
  today,
  weekStart,
  todayWeekday,
  nowMinutes,
  focus,
  reponseCoach,
  match,
  rappelWeekend,
  streakOnComplete,
  hygieneMission,
  weeklyReview,
  jeu,
  avant,
}: Props) {
  const { gagner, annuler, feter } = useJeu();
  const [, startTransition] = useTransition();
  const [selectedDay, setSelectedDay] = useState(todayWeekday);
  const [editMode, setEditMode] = useState(false);
  const [detail, setDetail] = useState<PlannedEvent | null>(null);
  const [missionOuverte, setMissionOuverte] = useState(false);
  const [voirFaites, setVoirFaites] = useState(false);
  const { fenetre, ouvrir, fermer } = useFenetre({ quetes: "quetes" });
  const [erreur, setErreur] = useState("");
  // mission notée à l'instant : la bande et la célébration réagissent sans
  // attendre le rendu serveur (les props reprennent la main juste après)
  const [missionJustDone, setMissionJustDone] = useState(false);

  // UI optimiste : le pointage bascule instantanément ; les props fraîches du
  // revalidatePath de l'action reprennent la main, un échec revient tout seul.
  const [pointages, pointer] = useOptimistic(
    completions,
    (curr: EventCompletion[], u: { eventId: string; status: CompletionStatus }) => {
      const existing = curr.find((c) => c.planned_event_id === u.eventId);
      return [
        ...curr.filter((c) => c.planned_event_id !== u.eventId),
        { ...(existing ?? { planned_event_id: u.eventId }), status: u.status } as EventCompletion,
      ];
    }
  );
  const completionOf = (eventId: string) => pointages.find((c) => c.planned_event_id === eventId);
  const isDone = (e: PlannedEvent) => completionOf(e.id)?.status === "done";

  const todayEvents = events.filter((e) => e.weekday === todayWeekday);

  // La mission d'hygiène est une tâche de la journée comme une autre : elle
  // pèse dans le % du jour. Elle n'est due que depuis son ouverture
  // (HYGIENE_MISSION_START) — les jours d'avant restent jugés sur le planning
  // seul, sinon la mise en ligne ferait retomber les journées déjà passées.
  const missionDueOn = (date: string) => Boolean(hygieneMission) && isMissionDay(date);
  const missionDoneOn = (date: string) =>
    (date === today && missionJustDone) || Boolean(hygieneMission?.notedDates.includes(date));

  const dayStates = Array.from({ length: 7 }, (_, i) => {
    const day = i + 1;
    const date = addDays(weekStart, i);
    // un événement ajouté en cours de semaine ne compte pas pour les jours
    // passés où il n'existait pas encore (cohérent avec la clôture du cron)
    const dayEvts = events.filter(
      (e) =>
        e.weekday === day &&
        (date >= today || !e.created_at || parisNow(new Date(e.created_at)).date <= date)
    );
    const mission = missionDueOn(date);
    const total = dayEvts.length + (mission ? 1 : 0);
    const done = dayEvts.filter(isDone).length + (mission && missionDoneOn(date) ? 1 : 0);
    return { day, date, total, done, complete: total > 0 && done === total };
  });
  const missionDueToday = missionDueOn(today);
  const missionDoneToday = missionDueToday && missionDoneOn(today);
  const isToday = selectedDay === todayWeekday;
  const jour = dayStates[selectedDay - 1];

  // Journée bouclée = toutes les tâches du planning ET la mission du jour.
  // `eventsDone` / `missionDone` viennent de l'appelant : les props serveur
  // n'ont pas encore bougé au moment de l'appel.
  function celebrateIfDayComplete(eventsDone: boolean, missionDone: boolean) {
    if (!eventsDone || !missionDone) return;
    const weekComplete =
      events.filter((e) => e.weekday !== todayWeekday).every(isDone) &&
      dayStates
        .filter((d) => d.date < today && missionDueOn(d.date))
        .every((d) => missionDoneOn(d.date));
    if (weekComplete) {
      perfectWeekFeedback();
      feter({
        illu: "badge-semaine-parfaite",
        surtitre: "100 % validé",
        titre: "Semaine parfaite",
        phrase: "Tout ce que tu avais prévu, tu l'as fait. C'est ça, la régularité.",
      });
    } else {
      dayCompleteFeedback();
      feter({
        ballon: streakOnComplete,
        surtitre: "Journée bouclée",
        titre: streakOnComplete > 1 ? `${streakOnComplete} jours de suite` : "C'est parti",
        phrase:
          streakOnComplete > 1
            ? "Ta série tient. Reviens demain pour la faire grandir."
            : "Premier jour de ta série. Reviens demain.",
      });
    }
  }

  function check(event: PlannedEvent, bouton: Element) {
    const status: CompletionStatus = isDone(event) ? "not_done" : "done";
    setErreur("");
    if (status === "done") {
      successFeedback();
      gagner(XP_VALUES.eventDone, AXE_EVENEMENT[event.event_type] ?? "mental", bouton);
      if (event.weekday === todayWeekday) {
        // calculé sur l'état optimiste : valider vite plusieurs tâches
        // d'affilée ne rate pas la célébration
        const eventsDone = todayEvents.every((e) => e.id === event.id || isDone(e));
        const missionDone = !missionDueToday || missionDoneToday;
        setTimeout(() => celebrateIfDayComplete(eventsDone, missionDone), 950);
      }
    } else {
      tapFeedback();
    }
    startTransition(async () => {
      pointer({ eventId: event.id, status });
      // le revalidatePath de l'action renvoie la page fraîche dans la même
      // réponse — pas de router.refresh() (ce serait un 2e rendu complet)
      const r = await checkEvent(event.id, weekStart, status);
      if (!r.ok) {
        if (status === "done") annuler(XP_VALUES.eventDone);
        setErreur(r.error);
      }
    });
  }

  if (editMode) {
    return (
      <div>
        <EnTete
          titre="Semaine type"
          action={
            <EdButton variant="navy" className="!px-4 !py-2.5 !text-[17px]" onClick={() => setEditMode(false)}>
              Terminé
            </EdButton>
          }
        >
          Elle revient chaque semaine. Change-la quand tes horaires bougent.
        </EnTete>
        <div className="mt-6">
          <PlanningEditor playerId={playerId} events={events} />
        </div>
      </div>
    );
  }

  const dayEvents = events
    .filter((e) => e.weekday === selectedDay)
    .sort((a, b) => a.event_time.localeCompare(b.event_time));
  const aFaire = dayEvents.filter((e) => !isDone(e));
  // l'action du moment : la prochaine à venir, sinon la première oubliée
  const vedette = isToday
    ? (aFaire.find((e) => timeToMinutes(e.event_time) + 30 >= nowMinutes) ?? aFaire[0])
    : undefined;
  const liste = dayEvents.filter((e) => e !== vedette);
  const restantes = liste.filter((e) => !isDone(e));
  const faites = liste.filter(isDone);
  // ce qui est fait se range sous une ligne, sauf s'il ne reste que ça à voir
  const replier = faites.length > 1 && (restantes.length > 0 || Boolean(vedette));
  const missionVisible = isToday && hygieneMission;
  const bilanVisible = selectedDay === 7;
  const repos = dayEvents.length === 0 && !missionVisible && !bilanVisible;

  const ligne = (e: PlannedEvent) => (
    <LigneAction
      key={e.id}
      illu={illuEvenement(e)}
      titre={eventLabel(e)}
      detail={`${formatTime(e.event_time)} · ${formatDuration(e.duration_minutes)}`}
      xp={selectedDay <= todayWeekday ? XP_VALUES.eventDone : undefined}
      fait={isDone(e)}
      couleur={AXE[AXE_EVENEMENT[e.event_type] ?? "mental"].couleur}
      onOuvrir={() => setDetail(e)}
      onCocher={selectedDay <= todayWeekday ? (b) => check(e, b) : undefined}
    />
  );

  const icones: IconeFlottante[] = [];
  if (jeu) {
    const bouclees = quetesBouclees(jeu.quetes);
    const coffrePret = jeu.coffre.fait >= jeu.coffre.cible && !jeu.coffre.ouvert;
    const aPrendre = (bouclees && !jeu.recuperees) || coffrePret;
    const reste = jeu.quetes.filter((q) => !queteFinie(q)).length;
    icones.push({
      cle: "quetes",
      illu: coffrePret ? "coffre-ferme" : "parchemin",
      label: "Quêtes",
      badge: aPrendre
        ? { texte: "!", ton: "or" }
        : reste > 0
          ? { texte: String(reste), ton: "rouge" }
          : bouclees
            ? "ok"
            : null,
      aide: aPrendre ? "récompense à prendre" : reste > 0 ? `encore ${reste}` : bouclees ? "bouclées" : undefined,
    });
  }
  const rappel = { texte: "1", ton: "rouge" } as const;
  icones.push(
    {
      cle: "match",
      illu: "match",
      label: "Match",
      badge: match.rempli ? "ok" : rappelWeekend ? rappel : null,
      aide: match.rempli ? "feuille remplie" : "remplir ma feuille de match",
    },
    {
      cle: "bilan",
      illu: "bilan",
      label: "Bilan",
      badge: weeklyReview.hasReview ? "ok" : rappelWeekend || weeklyReview.isCatchUp ? rappel : null,
      aide: weeklyReview.hasReview ? "envoyé" : "bilan de la semaine",
    }
  );
  if (focus || reponseCoach) icones.push({ cle: "focus", illu: "objectif", label: "Focus" });
  if (events.length > 0) icones.push({ cle: "semaine", illu: "reglages", label: "Semaine", aide: "modifier ma semaine type" });

  return (
    <div className="space-y-4">
      <div>
        <EnTete
          titre={
            // sur une ligne dès 360 px : le reste de la journée remonte d'autant
            <span className="text-[clamp(28px,8.2vw,38px)]">
              {isToday ? "Aujourd'hui" : WEEKDAY_LABELS[selectedDay - 1]}
              {jour.total > 0 && (
                <span className={jour.complete ? "text-or-encre" : "text-orange"}>
                  {" "}
                  {jour.done}/{jour.total}
                </span>
              )}
            </span>
          }
          action={<DisciplineCalendar history={dayHistory} today={today} />}
        />

        {/* La semaine : navy et coche d'or = journée bouclée, rouge = aujourd'hui */}
        <div className="mt-4 grid grid-cols-7 gap-1.5 pb-1.5" role="group" aria-label="Jours de la semaine">
          {dayStates.map((d, i) => {
            const ceJour = d.day === todayWeekday;
            const choisi = d.day === selectedDay;
            const pct = d.total > 0 ? Math.round((d.done / d.total) * 100) : 0;
            return (
              <button
                key={d.day}
                type="button"
                aria-pressed={choisi}
                onClick={() => {
                  tapFeedback();
                  setSelectedDay(d.day);
                }}
                aria-label={`${WEEKDAY_LABELS[i]} ${Number(d.date.slice(8))}, ${
                  d.total === 0 ? "repos" : `${d.done} sur ${d.total}`
                }`}
                className={`relative h-[54px] -skew-x-[11deg] overflow-visible rounded-[7px] border-2 transition-transform active:scale-95 ${
                  d.complete
                    ? "border-ink bg-ink text-warm"
                    : ceJour
                      ? "border-orange bg-card text-orange"
                      : "border-bord bg-card text-meta"
                }`}
              >
                {!d.complete && pct > 0 && (
                  <i
                    aria-hidden
                    className="absolute inset-x-0 bottom-0 block rounded-b-[5px] bg-ink/10"
                    style={{ height: `${pct}%` }}
                  />
                )}
                <span className="relative flex skew-x-[11deg] flex-col items-center">
                  <span className="text-[12px] font-bold leading-none">{WEEKDAY_LABELS_SHORT[i][0]}</span>
                  <span className="ed-value mt-1 flex h-[22px] items-center text-[21px]">
                    {d.complete ? <CheckIcon size={20} strokeWidth={3.2} /> : Number(d.date.slice(8))}
                  </span>
                </span>
                {choisi && (
                  <i aria-hidden className="absolute -bottom-[9px] left-[18%] right-[18%] block h-1 bg-orange" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {isToday && avant}

      {erreur && (
        <p role="alert" className="rounded-2xl bg-[#fdebec] px-4 py-3 text-[14px] font-semibold text-danger">
          {erreur}
        </p>
      )}

      {events.length === 0 ? (
        <div className="flex flex-col items-center py-4 text-center">
          <Illu nom="planning" taille={132} />
          <p className="ed-display mt-4 text-[30px]">Pose ta semaine</p>
          <p className="mt-2 max-w-[19rem] text-[15px] leading-relaxed text-meta">
            Entraînements, matchs, révisions : mets-les une fois, ils reviennent chaque semaine.
          </p>
          <EdButton variant="red" onClick={() => setEditMode(true)} className="mt-5">
            Construire ma semaine
          </EdButton>
        </div>
      ) : (
        <div>
          {vedette && (
            <ActionDuMoment
              event={vedette}
              enRetard={timeToMinutes(vedette.event_time) + 30 < nowMinutes}
              onCocher={(b) => check(vedette, b)}
              onDetail={() => setDetail(vedette)}
            />
          )}

          {isToday && !vedette && dayEvents.length > 0 && (
            <div className="ed-nuit flex items-center gap-4 px-5 py-4">
              <Illu nom={jour.complete ? "trophee" : "hygiene"} taille={84} />
              <div className="min-w-0 flex-1">
                <p className="ed-display text-[28px] text-white">
                  {jour.complete ? "Tout est fait" : "Plus qu'une chose"}
                </p>
                {jour.complete ? (
                  <p className="mt-1.5 text-[14px] leading-snug text-white/80">
                    Ta journée est bouclée. Repose-toi, tu l&apos;as mérité.
                  </p>
                ) : (
                  <button
                    type="button"
                    onClick={() => setMissionOuverte(true)}
                    className="ed-btn ed-btn-rouge mt-3 whitespace-nowrap !px-4 !text-[17px]"
                  >
                    Noter ma journée
                  </button>
                )}
              </div>
            </div>
          )}

          {repos && (
            <div className="flex items-center gap-4 rounded-[22px] bg-card px-4 py-4">
              <Illu nom="repos" taille={84} />
              <div>
                <p className="ed-display text-[26px]">Jour de repos</p>
                <p className="mt-1.5 text-[14px] leading-snug text-meta">
                  Rien de prévu. Ta série est protégée, récupère bien.
                </p>
              </div>
            </div>
          )}

          <ul className={`divide-y divide-hair ${vedette || isToday ? "mt-2" : ""}`}>
            {restantes.map(ligne)}
            {!replier && faites.map(ligne)}
            {missionVisible && (
              <LigneAction
                illu="hygiene"
                titre="Noter ma journée"
                detail={missionDoneToday ? "Notée. Tu peux corriger" : "Ce soir · sommeil, eau, repas"}
                xp={XP_VALUES.hygiene}
                fait={missionDoneToday}
                couleur={AXE.hygiene.couleur}
                rappel={!missionDoneToday && nowMinutes >= SOIR}
                onOuvrir={() => setMissionOuverte(true)}
              />
            )}
            {bilanVisible && (
              <LigneAction
                illu="bilan"
                titre="Bilan de la semaine"
                detail={weeklyReview.hasReview ? "Envoyé. Tu peux compléter" : "18h00 · deux minutes"}
                xp={XP_VALUES.bilan}
                fait={weeklyReview.hasReview}
                couleur={AXE.mental.couleur}
                rappel={todayWeekday === 7 && !weeklyReview.hasReview && nowMinutes >= SOIR}
                onOuvrir={() => ouvrir("bilan")}
              />
            )}
            {replier && (
              <li>
                <button
                  type="button"
                  aria-expanded={voirFaites}
                  onClick={() => setVoirFaites((v) => !v)}
                  className="flex min-h-[52px] w-full items-center gap-3 text-left"
                >
                  <span className="flex -space-x-3 opacity-60" aria-hidden>
                    {faites.slice(0, 4).map((e) => (
                      <Illu key={e.id} nom={illuEvenement(e)} taille={30} />
                    ))}
                  </span>
                  <span className="flex-1 text-[15px] font-semibold text-meta">{faites.length} déjà faites</span>
                  <ChevronDown
                    size={20}
                    aria-hidden
                    className={`mr-2 shrink-0 text-meta transition-transform ${voirFaites ? "rotate-180" : ""}`}
                  />
                </button>
              </li>
            )}
            {replier && voirFaites && faites.map(ligne)}
          </ul>

          {!isToday && dayEvents.length > 0 && (
            <p className="mt-3 text-[13px] text-meta">
              {selectedDay > todayWeekday
                ? "Tu pourras cocher ces actions le jour venu."
                : "Jour passé : tu peux encore valider ce que tu as fait."}
            </p>
          )}
        </div>
      )}

      <IconesFlottantes
        icones={icones}
        onOuvrir={(cle) => (cle === "semaine" ? setEditMode(true) : ouvrir(cle))}
      />

      {jeu && (
        <Modal open={fenetre === "quetes"} onClose={fermer} title="Quêtes du jour" variant="retro">
          <QuetesDuJour
            quetes={jeu.quetes}
            recuperees={jeu.recuperees}
            coffre={jeu.coffre}
            onPartir={fermer}
          />
        </Modal>
      )}
      <FeuilleMatch open={fenetre === "match"} onClose={fermer} records={match.records} />
      <Modal
        open={fenetre === "focus"}
        onClose={fermer}
        title={focus ? "Mon focus" : "Réponse du coach"}
        variant="retro"
      >
        {focus && (
          <div className="flex items-center gap-4">
            <Illu nom="objectif" taille={66} />
            <div className="min-w-0 flex-1">
              <p className="ed-serif text-[21px]">{focus.text}</p>
              <p className="mt-1.5 text-[13px] text-meta">
                {focus.source === "coach" ? "Donné par ton coach" : "Tiré de ton dernier bilan"}
              </p>
            </div>
          </div>
        )}
        {reponseCoach && (
          <div className={focus ? "mt-5 border-t border-hair pt-4" : ""}>
            <p className="text-[13px] font-semibold text-meta">{reponseCoach.titre}</p>
            <p className="mt-1.5 whitespace-pre-wrap text-[15px] leading-relaxed">{reponseCoach.texte}</p>
          </div>
        )}
      </Modal>

      {detail && (
        <EventDetailModal
          event={detail}
          completion={completionOf(detail.id)}
          open
          onClose={() => setDetail(null)}
          onCocher={
            detail.weekday <= todayWeekday
              ? (b) => {
                  check(detail, b);
                  setDetail(null);
                }
              : undefined
          }
        />
      )}
      {hygieneMission && (
        <Modal
          open={missionOuverte}
          onClose={() => setMissionOuverte(false)}
          title="Ma journée"
          variant="retro"
        >
          <HygieneForm
            date={today}
            dateLabel={hygieneMission.dateLabel}
            initial={hygieneMission.log}
            frameless
            onSaved={() => {
              setMissionJustDone(true);
              setTimeout(() => setMissionOuverte(false), 900);
              if (!missionDoneToday) {
                setTimeout(() => celebrateIfDayComplete(todayEvents.every(isDone), true), 1100);
              }
            }}
          />
        </Modal>
      )}
      <ReviewModal open={fenetre === "bilan"} onClose={fermer} review={weeklyReview} />
    </div>
  );
}

/** Le bloc navy : une seule chose à faire maintenant, et son bouton. */
function ActionDuMoment({
  event,
  enRetard,
  onCocher,
  onDetail,
}: {
  event: PlannedEvent;
  enRetard: boolean;
  onCocher: (bouton: Element) => void;
  onDetail: () => void;
}) {
  const seances = event.event_type === "training_basket" || event.event_type === "prep_physique";
  return (
    <div className="ed-nuit relative overflow-hidden px-4 pb-4 pt-3.5">
      <Illu nom={illuEvenement(event)} taille={112} className="absolute -right-3 -top-1" priority />
      <div className="relative max-w-[72%]">
        <p className="flex items-center gap-2.5 text-[13px] font-semibold text-white/80">
          <span className="ed-tag" style={{ background: enRetard ? "var(--color-warm)" : "var(--color-orange)" }}>
            <span className={enRetard ? "text-ink" : ""}>{enRetard ? "À rattraper" : "Maintenant"}</span>
          </span>
          <span className="whitespace-nowrap">
            {formatTime(event.event_time)} · {formatDuration(event.duration_minutes)}
          </span>
        </p>
        <p className="ed-display mt-2.5 text-[30px] text-white">{eventLabel(event)}</p>
      </div>
      <div className="relative mt-3.5 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={(e) => onCocher(e.currentTarget)}
          className="ed-btn ed-btn-rouge flex-auto whitespace-nowrap !px-4 max-[400px]:!px-2.5"
        >
          C&apos;est fait
          <span className="text-[17px] text-white/85">+{XP_VALUES.eventDone}</span>
        </button>
        {seances ? (
          <Link href="/seances" className="ed-btn flex-auto whitespace-nowrap !bg-white/12 !px-4 !shadow-none max-[400px]:!px-2.5">
            Mes séances
          </Link>
        ) : (
          <button type="button" onClick={onDetail} className="ed-btn flex-auto whitespace-nowrap !bg-white/12 !px-4 !shadow-none max-[400px]:!px-2.5">
            Conseils
          </button>
        )}
      </div>
    </div>
  );
}
