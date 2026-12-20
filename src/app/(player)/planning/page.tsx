import { createClient, getCachedUser } from "@/lib/supabase/server";
import {
  addDays,
  currentWeekStart,
  formatDateFr,
  formatWeekRangeFr,
  parisNow,
} from "@/lib/dates";
import { activeDayStreak } from "@/lib/discipline";
import { canUseHygiene, toOffer } from "@/lib/offers";
import { HYGIENE_MISSION_START } from "@/lib/hygiene";
import { PlanningView } from "@/components/planning/PlanningView";
import { WeeklyReviewLauncher } from "@/components/planning/WeeklyReviewLauncher";
import { MatchSheetLauncher } from "@/components/planning/MatchSheetLauncher";
import { IntegrationCard } from "@/components/planning/IntegrationCard";
import { getIntegrationRows } from "@/lib/integration-data";
import { Illu } from "@/components/jeu/Illu";
import { getEtatJeu, getPointages } from "@/lib/jeu/etat";
import { computeMatchRecords } from "@/lib/gamification";
import type { DayOutcome } from "@/components/planning/DisciplineCalendar";
import type {
  EventCompletion,
  HygieneLog,
  MatchStat,
  PlannedEvent,
  ReviewHealthStatus,
} from "@/lib/types";

export const metadata = { title: "Planning — VPF" };
export const dynamic = "force-dynamic";

export default async function PlanningPage() {
  const supabase = await createClient();
  const user = await getCachedUser();
  if (!user) return null;

  const weekStart = currentWeekStart();
  const prevWeekStart = addDays(weekStart, -7);
  const now = parisNow();

  // Une seule vague de requêtes parallèles : chaque batch séquentiel ajoute
  // un aller-retour complet vers Supabase au temps de chargement de l'onglet.
  const [
    { data: events },
    { data: completions },
    allCompletions,
    { data: coachRow },
    { data: lastReview },
    { data: coachFocusRow },
    { data: thisWeekReview },
    { data: matchStats },
    { data: hygieneToday },
    { data: hygieneDates },
    etat,
  ] = await Promise.all([
    supabase
      .from("planned_events")
      .select("*")
      .eq("player_id", user.id)
      .order("weekday")
      .order("event_time"),
    supabase
      .from("event_completions")
      .select("*")
      .eq("player_id", user.id)
      .eq("week_start", weekStart),
    // historique complet pour la série en cours (badge flamme)
    getPointages(user.id),
    supabase
      .from("players")
      .select("availability, offer")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("weekly_reviews")
      .select("to_improve, coach_reply, week_start")
      .eq("player_id", user.id)
      .eq("week_start", prevWeekStart)
      .maybeSingle(),
    supabase.from("coach_focus").select("content").eq("player_id", user.id).maybeSingle(),
    supabase
      .from("weekly_reviews")
      .select("went_well, to_improve, health_status, health_note, coach_reply, week_start")
      .eq("player_id", user.id)
      .eq("week_start", weekStart)
      .maybeSingle(),
    supabase
      .from("match_stats")
      .select("*")
      .eq("player_id", user.id)
      .order("match_date", { ascending: false }),
    // mission du jour (offre formation) : la saisie d'hygiène d'aujourd'hui,
    // qui pré-remplit le formulaire. En offre perf la RLS (0026) ne renvoie
    // rien ; la mission est de toute façon écartée plus bas.
    supabase
      .from("hygiene_logs")
      .select("*")
      .eq("player_id", user.id)
      .eq("log_date", now.date)
      .maybeSingle(),
    // jours déjà notés (dates seules) : la frise et le calendrier de
    // discipline les comptent comme une tâche accomplie de la journée
    supabase
      .from("hygiene_logs")
      .select("log_date")
      .eq("player_id", user.id)
      .gte("log_date", HYGIENE_MISSION_START),
    getEtatJeu(user.id),
  ]);

  // parcours d'intégration (semaines A à E) : la liste de tâches posée d'office
  // en tête de l'accueil, tant qu'il n'est pas terminé. Gelé pendant une absence.
  const integration =
    coachRow && (coachRow.availability ?? "available") === "available"
      ? (await getIntegrationRows(supabase, [{ id: user.id }]))[user.id]
      : null;

  // série que le joueur ATTEINT en bouclant aujourd'hui = série jusqu'à hier + 1.
  // Robuste au décalage : ne dépend pas de l'état de la journée en cours (donc
  // pas de double comptage si on dé-coche puis re-coche la dernière tâche).
  const streakOnComplete = activeDayStreak(allCompletions, addDays(now.date, -1)) + 1;

  // Offre formation : la mission d'hygiène est due chaque jour depuis son
  // ouverture et compte comme une tâche de la journée (frise + calendrier).
  const hasMission = canUseHygiene(toOffer(coachRow?.offer));
  const notedDates = (hygieneDates ?? []).map((row) => row.log_date as string);

  // historique jour par jour (calendrier de discipline) : complet quand tous
  // les pointages du jour sont "done", partiel dès qu'un seul l'est
  const dayHistory: Record<string, DayOutcome> = {};
  {
    const byDate = new Map<string, { done: number; total: number }>();
    for (const c of allCompletions) {
      const date = addDays(c.week_start, c.weekday - 1);
      if (date > now.date) continue;
      const entry = byDate.get(date) ?? { done: 0, total: 0 };
      entry.total++;
      if (c.status === "done") entry.done++;
      byDate.set(date, entry);
    }

    // la mission pèse dans chaque journée depuis HYGIENE_MISSION_START —
    // jamais avant, sinon les journées déjà classées « complètes » se
    // retrouveraient rétroactivement partielles
    if (hasMission) {
      const noted = new Set(notedDates);
      for (let date = HYGIENE_MISSION_START; date <= now.date; date = addDays(date, 1)) {
        const entry = byDate.get(date) ?? { done: 0, total: 0 };
        entry.total++;
        if (noted.has(date)) entry.done++;
        byDate.set(date, entry);
      }
    }
    for (const [date, e] of byDate) {
      // la journée en cours n'est pas terminée : pas de « manqué » prématuré
      if (date === now.date && e.done === 0) continue;
      dayHistory[date] = e.done === e.total ? "complete" : e.done > 0 ? "partial" : "missed";
    }
  }

  // Feuille de match + bilan déplacés dans le planning (pastilles en bas). Un
  // « ? » jaune apparaît le week-end (samedi/dimanche) tant que NI le bilan NI
  // une feuille de match de la semaine n'ont été remplis — il s'arrête dès que
  // l'un des deux l'est.
  const records = computeMatchRecords((matchStats ?? []) as MatchStat[]);

  // Quelle semaine le bilan vise-t-il ?
  //
  // Le rendez-vous est le dimanche 18 h, mais beaucoup le remplissent le lundi
  // en pensant clore la semaine écoulée. En écrivant toujours la semaine
  // courante, ce rattrapage éteignait le rappel du dimanche suivant et laissait
  // le coach avec une alerte « bilan manquant » que rien ne pouvait résoudre.
  // Lundi et mardi, tant que la semaine passée n'a pas de bilan, c'est donc
  // ELLE qu'on vise ; la modale annonce la semaine visée dans tous les cas.
  const isCatchUp = now.isoWeekday <= 2 && !lastReview;
  const targetWeekStart = isCatchUp ? prevWeekStart : weekStart;
  const targetReview = isCatchUp ? null : thisWeekReview;
  const hasReview = Boolean(targetReview);

  // état du bilan visé : partagé par la pastille du bas et le rendez-vous fixe
  // du dimanche 18 h dans le planning
  const weeklyReview = {
    hasReview,
    initialWentWell: targetReview?.went_well ?? "",
    initialToImprove: targetReview?.to_improve ?? "",
    initialHealthStatus: (targetReview?.health_status ?? "") as ReviewHealthStatus,
    initialHealthNote: targetReview?.health_note ?? "",
    weekStart: targetWeekStart,
    weekLabel: formatWeekRangeFr(targetWeekStart),
    isCatchUp,
  };
  const hasMatchThisWeek = (matchStats ?? []).some((m) => m.match_date >= weekStart);
  const isWeekend = now.isoWeekday >= 6;
  const remind = isWeekend && !hasReview && !hasMatchThisWeek;
  // Réponse du coach au bilan : celle de la semaine en cours en priorité,
  // sinon celle de la semaine passée (le coach répond souvent lundi/mardi)
  const coachReply = thisWeekReview?.coach_reply?.trim()
    ? { text: thisWeekReview.coach_reply.trim(), weekStart: thisWeekReview.week_start }
    : lastReview?.coach_reply?.trim()
      ? { text: lastReview.coach_reply.trim(), weekStart: lastReview.week_start }
      : null;

  const coachFocus = coachFocusRow?.content?.trim() || null;
  const playerFocus = lastReview?.to_improve?.trim() || null;
  const focus = coachFocus
    ? { text: coachFocus, source: "coach" as const }
    : playerFocus
      ? { text: playerFocus, source: "player" as const }
      : null;

  // Mission journalière : noter son hygiène de vie, tous les soirs. Réservée à
  // l'offre formation (src/lib/offers.ts) — un joueur perf ne la voit jamais.
  const hygieneMission = hasMission
    ? {
        dateLabel: formatDateFr(now.date),
        log: (hygieneToday ?? null) as HygieneLog | null,
        notedDates,
      }
    : null;

  const absent = coachRow?.availability && coachRow.availability !== "available";

  return (
    <div className="space-y-7">
      <PlanningView
        playerId={user.id}
        events={(events ?? []) as PlannedEvent[]}
        completions={(completions ?? []) as EventCompletion[]}
        dayHistory={dayHistory}
        today={now.date}
        weekStart={weekStart}
        todayWeekday={now.isoWeekday}
        nowMinutes={now.minutesOfDay}
        focus={focus}
        streakOnComplete={streakOnComplete}
        hygieneMission={hygieneMission}
        weeklyReview={weeklyReview}
        jeu={
          etat.quetes.pretes && !absent
            ? {
                quetes: etat.quetes.liste,
                recuperees: etat.quetes.recuperees,
                coffre: etat.coffre,
              }
            : null
        }
        avant={
          absent || integration ? (
            <>
              {/* Indisponibilité (posée par le coach) : série et discipline gelées */}
              {absent && (
                <div className="flex items-center gap-4 rounded-[22px] bg-card px-4 py-4">
                  <Illu
                    nom={coachRow.availability === "injured" ? "prevention" : "repos"}
                    taille={72}
                  />
                  <div>
                    <p className="ed-display text-[24px]">
                      {coachRow.availability === "injured" ? "Mode blessé" : "Mode vacances"}
                    </p>
                    <p className="mt-1.5 text-[14px] leading-snug text-meta">
                      {coachRow.availability === "injured"
                        ? "Ta série est gelée le temps de te soigner. Le terrain t'attend."
                        : "Ta série est gelée pendant tes vacances. Profite et reviens en forme."}
                    </p>
                  </div>
                </div>
              )}
              {integration && <IntegrationCard row={integration} />}
            </>
          ) : null
        }
      />

      {/* Réponse du coach au bilan hebdo */}
      {coachReply && (
        <section className="rounded-[22px] bg-card px-4 py-4">
          <p className="text-[13px] font-semibold text-meta">
            Réponse du coach à ton bilan du {formatDateFr(coachReply.weekStart)}
          </p>
          <p className="mt-1.5 text-[15px] leading-relaxed">{coachReply.text}</p>
        </section>
      )}

      {/* Feuille de match + bilan de la semaine ; « ? » de rappel le week-end
          tant que ni l'un ni l'autre n'est rempli. */}
      <div className="grid grid-cols-2 gap-3">
        <MatchSheetLauncher records={records} hasMatch={hasMatchThisWeek} remind={remind} />
        <WeeklyReviewLauncher review={weeklyReview} remind={remind} />
      </div>
    </div>
  );
}
