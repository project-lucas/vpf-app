import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { addDays } from "@/lib/dates";
import { computeBadges, longestRun, type BadgeStatus } from "@/lib/gamification";
import { getActes, getEtatJeu } from "./etat";

/** Les trophées du joueur, dérivés de ses actes (rien n'est stocké). */
export const getTrophees = cache(async (userId: string): Promise<BadgeStatus[]> => {
  const supabase = await createClient();
  const [actes, etat, { data: habitudes }] = await Promise.all([
    getActes(userId),
    getEtatJeu(userId),
    // anciennes habitudes manuelles : leurs séries comptent encore, personne ne
    // perd un badge déjà gagné
    supabase.from("habit_checks").select("habit_id, check_date").eq("player_id", userId),
  ]);

  const parHabitude = new Map<string, string[]>();
  for (const c of habitudes ?? []) {
    parHabitude.set(c.habit_id, [...(parHabitude.get(c.habit_id) ?? []), c.check_date]);
  }
  const faits = actes.pointages.filter((p) => p.status === "done");
  const chrono = [...actes.matchs].reverse();
  // à égalité, c'est le match qui a ÉTABLI le record qui le garde
  const record = chrono.reduce<(typeof chrono)[number] | null>(
    (m, x) => (m === null || x.points > m.points ? x : m),
    null
  );

  return computeBadges({
    bestHabitRun: Math.max(
      0,
      longestRun(new Set(faits.map((c) => addDays(c.week_start, c.weekday - 1)))),
      ...[...parHabitude.values()].map((d) => longestRun(d))
    ),
    matchCount: chrono.length,
    recordBeaten: chrono.length >= 2 && record !== null && record.id !== chrono[0].id,
    perfectWeekCount: actes.semaines.filter(
      (s) => s.planned_count > 0 && s.done_count >= s.planned_count
    ).length,
    sessionsDone: actes.seances.length,
    habitChecks: actes.habitChecks,
    eventsDone: faits.length,
    hasBigGame: chrono.some((m) => m.points >= 20),
    bestThreesInMatch: Math.max(0, ...chrono.map((m) => m.threes_made)),
    level: etat.xp.level,
  });
});
