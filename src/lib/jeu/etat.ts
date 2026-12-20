import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { addDays, currentWeekStart, parisNow } from "@/lib/dates";
import { activeDayStreak, bestActiveDayStreak } from "@/lib/discipline";
import { computeXp, xpEvenement, type XpState } from "@/lib/gamification";
import { canUseHygiene, toOffer } from "@/lib/offers";
import type { CompletionStatus, EventType, MatchStat, PlayerOffer, SessionPole } from "@/lib/types";
import { calculerRadar, FENETRE_JOURS, type ActeSeance, type Radar } from "./radar";
import { CIBLE_COFFRE, quetesBouclees, quetesDuJour, type Quete } from "./quetes";
import { calculerNiveaux, type Niveaux } from "./niveaux";
import { etatChallenges, type Challenge, type ChallengeResult, type EtatChallenge } from "./challenges";

// Tout ce que le jeu lit d'un joueur, en UNE vague de requêtes par rendu
// (`cache` : le layout, la page et leurs blocs se partagent le résultat).
// La RLS s'applique : on ne lit que ce que l'appelant a le droit de voir.

type Supabase = Awaited<ReturnType<typeof createClient>>;

export interface Pointage {
  status: CompletionStatus;
  week_start: string;
  weekday: number;
  event_time: string;
  event_type: EventType;
  duration_minutes: number | null;
  custom_name: string;
  custom_icon: string;
  custom_color: string;
}

const PAGE = 1000;

/** PostgREST coupe à 1 000 lignes : une saison de pointages les dépasse. */
async function tousLesPointages(supabase: Supabase, userId: string): Promise<Pointage[]> {
  const lignes: Pointage[] = [];
  for (let de = 0; ; de += PAGE) {
    const { data } = await supabase
      .from("event_completions")
      .select(
        "status, week_start, weekday, event_time, event_type, duration_minutes, custom_name, custom_icon, custom_color"
      )
      .eq("player_id", userId)
      .order("week_start")
      .order("weekday")
      .order("event_time")
      .order("id")
      .range(de, de + PAGE - 1);
    lignes.push(...((data ?? []) as Pointage[]));
    if (!data || data.length < PAGE) return lignes;
  }
}

const un = <T>(v: T | T[] | null | undefined): T | null =>
  (Array.isArray(v) ? v[0] : v) ?? null;

export const getPointages = cache(async (userId: string) =>
  tousLesPointages(await createClient(), userId)
);

interface SeanceFaite {
  fait_le: string;
  weekday: number | null;
  session_id: string | null;
  pole: SessionPole | null;
  categories: string[] | null;
  duration_minutes: number | null;
}

/**
 * Les séances terminées, y compris celles retirées du programme depuis (la RLS
 * les cache au joueur, d'où la fonction SQL). Tant que la 0057 n'est pas
 * passée, on se contente des lignes de pointage : l'XP reste juste.
 */
async function getSeancesFaites(supabase: Supabase, userId: string): Promise<SeanceFaite[]> {
  const { data } = await supabase.rpc("seances_faites", { p_player: userId });
  if (data) return data as SeanceFaite[];
  const { data: lignes } = await supabase
    .from("session_completions")
    .select("updated_at")
    .eq("player_id", userId)
    .eq("status", "done");
  return (lignes ?? []).map((l) => ({
    fait_le: l.updated_at as string,
    weekday: null,
    session_id: null,
    pole: null,
    categories: null,
    duration_minutes: null,
  }));
}

export const getActes = cache(async (userId: string) => {
  const supabase = await createClient();
  const now = parisNow();
  const debut = addDays(now.date, -(FENETRE_JOURS + 7));

  const [
    pointages,
    seancesFaites,
    { count: habitChecks },
    { count: hygieneTotal },
    { data: matchs },
    { data: hygiene },
    { data: bilans },
    { data: semaines },
    { data: planning },
    { data: programme },
    { data: joueur },
    // tables de la 0057 : `data` vaut null tant que la migration n'est pas
    // passée — l'écran s'affiche alors sans quêtes ni challenges
    { data: recompenses },
    { data: challenges },
    { data: essais },
  ] = await Promise.all([
    getPointages(userId),
    getSeancesFaites(supabase, userId),
    supabase
      .from("habit_checks")
      .select("habit_id", { count: "exact", head: true })
      .eq("player_id", userId),
    supabase
      .from("hygiene_logs")
      .select("log_date", { count: "exact", head: true })
      .eq("player_id", userId),
    supabase
      .from("match_stats")
      .select("*")
      .eq("player_id", userId)
      .order("match_date", { ascending: false }),
    supabase
      .from("hygiene_logs")
      .select("log_date, sleep_hours, hydration, carbs, proteins, vitamins")
      .eq("player_id", userId)
      .gte("log_date", debut),
    supabase
      .from("weekly_reviews")
      .select("week_start")
      .eq("player_id", userId),
    supabase
      .from("weekly_summaries")
      .select("week_start, planned_count, done_count")
      .eq("player_id", userId),
    supabase.from("planned_events").select("id, weekday, event_type").eq("player_id", userId),
    supabase
      .from("session_assignments")
      .select("id, weekday, session:library_sessions!inner(pole), completion:session_completions(status, updated_at)")
      .eq("player_id", userId)
      .is("removed_at", null),
    supabase
      .from("players")
      .select("position, offer, availability")
      .eq("id", userId)
      .maybeSingle(),
    supabase.from("player_rewards").select("kind, ref, xp").eq("player_id", userId),
    supabase.from("challenges").select("*").lte("month", now.date),
    supabase
      .from("challenge_results")
      .select("id, challenge_id, value, achieved_on")
      .eq("player_id", userId),
  ]);

  const seances: (ActeSeance & { weekday: number | null })[] = seancesFaites.map((s) => ({
    date: parisNow(new Date(s.fait_le)).date,
    weekday: s.weekday,
    sessionId: s.session_id,
    pole: s.pole ?? "basket",
    categories: s.categories ?? [],
    duration_minutes: s.duration_minutes ?? 45,
  }));

  return {
    now,
    pointages,
    seances,
    habitChecks: habitChecks ?? 0,
    hygieneTotal: hygieneTotal ?? 0,
    matchs: (matchs ?? []) as MatchStat[],
    hygiene: (hygiene ?? []) as {
      log_date: string;
      sleep_hours: number;
      hydration: number;
      carbs: number;
      proteins: number;
      vitamins: number;
    }[],
    bilans: (bilans ?? []).map((b) => b.week_start as string).filter((l) => l >= debut),
    bilansTotal: bilans?.length ?? 0,
    semaines: (semaines ?? []) as { week_start: string; planned_count: number; done_count: number }[],
    planning: (planning ?? []) as { id: string; weekday: number; event_type: EventType }[],
    programme: (programme ?? []).map((a) => {
      const s = un(a.session) as { pole: SessionPole } | null;
      const c = un(a.completion) as { status: CompletionStatus; updated_at: string } | null;
      return {
        weekday: a.weekday as number | null,
        pole: s?.pole ?? ("basket" as SessionPole),
        fait: c?.status === "done",
        faitLe: c?.status === "done" ? parisNow(new Date(c.updated_at)).date : null,
      };
    }),
    position: (joueur?.position as string | null) ?? null,
    offer: toOffer(joueur?.offer) as PlayerOffer,
    disponible: (joueur?.availability ?? "available") === "available",
    /** la migration 0057 est en place */
    jeuPret: recompenses !== null,
    recompenses: (recompenses ?? []) as { kind: "quetes" | "coffre"; ref: string; xp: number }[],
    challenges: (challenges ?? []).map((c) => ({
      ...c,
      target: Number(c.target),
      max_value: Number(c.max_value),
    })) as Challenge[],
    essais: (essais ?? []).map((e) => ({ ...e, value: Number(e.value) })) as ChallengeResult[],
  };
});

export type Actes = Awaited<ReturnType<typeof getActes>>;

export interface EtatJeu {
  userId: string;
  aujourdhui: string;
  xp: XpState;
  serie: number;
  meilleureSerie: number;
  /** la journée en cours a déjà nourri la série */
  serieFaite: boolean;
  /** les niveaux des six domaines : ce que montre le radar du joueur */
  niveaux: Niveaux;
  /** le travail des six dernières semaines : note globale, alertes du staff */
  radar: Radar;
  position: string | null;
  offer: PlayerOffer;
  quetes: { liste: Quete[]; bouclees: boolean; recuperees: boolean; pretes: boolean };
  coffre: { fait: number; cible: number; ouvert: boolean; pret: boolean };
  challenges: EtatChallenge[];
}

export function calculerEtat(userId: string, a: Actes): EtatJeu {
  const { date, isoWeekday } = a.now;
  const lundi = currentWeekStart();
  const faits = a.pointages.filter((p) => p.status === "done");
  const joursActifs = new Set(faits.map((p) => addDays(p.week_start, p.weekday - 1))).size;
  const challenges = etatChallenges(a.challenges, a.essais, a.matchs);
  const bonus =
    a.recompenses.reduce((t, r) => t + r.xp, 0) + challenges.reduce((t, c) => t + c.xp, 0);

  const duJour = a.planning.filter((e) => e.weekday === isoWeekday);
  const pointesDuJour = faits.filter((p) => p.week_start === lundi && p.weekday === isoWeekday);
  const faitType = (types: EventType[]) => pointesDuJour.some((p) => types.includes(p.event_type));
  const prevuType = (types: EventType[]) => duJour.some((e) => types.includes(e.event_type));
  const programme = a.programme.filter((s) => s.weekday === isoWeekday);
  // une séance se coche une fois pour toutes : restent à faire celles du jour
  // non validées, plus celles validées aujourd'hui
  const aFaire = programme.filter((s) => !s.fait || s.faitLe === date);
  const moisChallenges = challenges.filter((c) => c.challenge.month.slice(0, 7) === date.slice(0, 7));
  const saisissables = moisChallenges.filter((c) => !c.challenge.metric);

  const liste = a.disponible
    ? quetesDuJour({
        date,
        isoWeekday,
        prevus: duJour.length,
        faits: Math.min(duJour.length, pointesDuJour.length),
        revisionPrevue: prevuType(["revision_scolaire"]),
        revisionFaite: faitType(["revision_scolaire"]),
        soinPrevu: prevuType(["mobilite"]) || aFaire.some((s) => s.pole === "routine"),
        soinFait:
          faitType(["mobilite"]) || a.seances.some((s) => s.pole === "routine" && s.date === date),
        seancesPrevues: aFaire.length,
        seancesFaites: a.seances.filter((s) => s.date === date).length,
        hygiene: canUseHygiene(a.offer),
        hygieneNotee: a.hygiene.some((h) => h.log_date === date),
        challengeOuvert: saisissables.some((c) => !c.reussi),
        challengeTente: a.essais.some((e) => e.achieved_on === date),
        bilanFait: a.bilans.includes(lundi),
      })
    : [];
  const joursQuetes = a.recompenses.filter((r) => r.kind === "quetes" && r.ref >= lundi).length;

  return {
    userId,
    aujourdhui: date,
    xp: computeXp({
      eventsXp: faits.reduce((t, p) => t + xpEvenement(p.event_type), 0),
      activeDays: joursActifs,
      habitChecks: a.habitChecks,
      sessionsDone: a.seances.length,
      matches: a.matchs.length,
      hygieneLogs: a.hygieneTotal,
      bilans: a.bilansTotal,
      bonus,
    }),
    serie: activeDayStreak(a.pointages, date),
    meilleureSerie: bestActiveDayStreak(a.pointages, date),
    serieFaite: pointesDuJour.length > 0,
    niveaux: calculerNiveaux({
      position: a.position,
      evenements: a.pointages,
      seances: a.seances,
      matchs: a.matchs,
      journeesNotees: a.hygieneTotal,
      bilans: a.bilansTotal,
      habitudes: a.habitChecks,
      joursActifs,
      recompenses: a.recompenses,
      challenges: challenges.map((c) => ({ xp: c.xp, kind: c.challenge.kind })),
    }),
    radar: calculerRadar(
      {
        position: a.position,
        evenements: a.pointages,
        seances: a.seances,
        matchs: a.matchs,
        hygiene: a.hygiene,
        bilans: a.bilans,
        challenges: a.essais.map((e) => e.achieved_on),
      },
      date
    ),
    position: a.position,
    offer: a.offer,
    quetes: {
      liste,
      bouclees: quetesBouclees(liste),
      recuperees: a.recompenses.some((r) => r.kind === "quetes" && r.ref === date),
      pretes: a.jeuPret,
    },
    coffre: {
      fait: Math.min(CIBLE_COFFRE, joursQuetes),
      cible: CIBLE_COFFRE,
      ouvert: a.recompenses.some((r) => r.kind === "coffre" && r.ref === lundi),
      pret: a.jeuPret,
    },
    challenges,
  };
}

export const getEtatJeu = cache(
  async (userId: string): Promise<EtatJeu> => calculerEtat(userId, await getActes(userId))
);
