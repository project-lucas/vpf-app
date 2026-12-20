import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays, currentWeekStart, daysBetween, parisNow, weekStartOf } from "./dates";
import { isMatchPeriod } from "./player-gates";
import {
  INTEGRATION_ITEMS,
  INTEGRATION_WEEKS,
  type IntegrationItem,
  type IntegrationItemKey,
  type IntegrationManual,
  type IntegrationRow,
  type IntegrationWeek,
} from "./integration";

/**
 * Lit le parcours d'intégration de chaque joueur (cf. `integration.ts`) :
 * une vague de requêtes sous RLS, puis le calcul étape par étape — une étape
 * entièrement validée ouvre la suivante le lundi d'après, une étape incomplète
 * reste l'étape en cours. Sert le tableau du staff comme la carte du joueur
 * (qui ne lit, sous RLS, que ses propres lignes).
 *
 * Départ : **cocher la visio de départ lance la semaine A**, la semaine même
 * (le lundi de la semaine où `kickoff_done_at` a été posé). Le staff peut
 * aussi fixer la date lui-même (`players.integration_start`, qui l'emporte).
 * Sans visio cochée ni date fixée, le joueur n'a pas encore de parcours.
 */

/** PostgREST plafonne à 1000 lignes : on tourne les pages. */
async function fetchAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null }>
): Promise<T[]> {
  const size = 1000;
  const out: T[] = [];
  for (let from = 0; from < 20_000; from += size) {
    const { data } = await page(from, from + size - 1);
    if (!data || data.length === 0) break;
    out.push(...data);
    if (data.length < size) break;
  }
  return out;
}

/** Le lundi de la semaine où la visio de départ a été cochée, null tant qu'elle ne l'est pas. */
export function defaultIntegrationStart(kickoffDoneAt: string | null): string | null {
  return kickoffDoneAt ? weekStartOf(parisNow(new Date(kickoffDoneAt)).date) : null;
}

type EventRow = { player_id: string; week_start: string; event_type: string };
type SessionRow = {
  player_id: string;
  updated_at: string;
  assignment: { session: { pole: string } | { pole: string }[] | null } | { session: { pole: string } | { pole: string }[] | null }[] | null;
};

function one<T>(v: T | T[] | null | undefined): T | null {
  return Array.isArray(v) ? (v[0] ?? null) : (v ?? null);
}

export async function getIntegrationRows(
  supabase: SupabaseClient,
  players: { id: string }[]
): Promise<Record<string, IntegrationRow>> {
  const result: Record<string, IntegrationRow> = {};
  if (players.length === 0) return result;
  const ids = players.map((p) => p.id);

  const [{ data: settings }, { data: checks }, { data: taps }] = await Promise.all([
    supabase.from("players").select("id, integration_start, kickoff_done_at").in("id", ids),
    supabase.from("integration_checks").select("player_id, week, item, state, updated_at").in("player_id", ids),
    supabase
      .from("integration_validations")
      .select("player_id, week, item, created_at")
      .in("player_id", ids)
      .order("created_at"),
  ]);
  const settingById = new Map((settings ?? []).map((s) => [s.id as string, s]));

  const startById = new Map<string, { start: string | null; manual: boolean }>();
  for (const p of players) {
    const fixed = (settingById.get(p.id)?.integration_start as string | null | undefined) ?? null;
    startById.set(p.id, fixed ? { start: fixed, manual: true } : { start: defaultIntegrationStart((settingById.get(p.id)?.kickoff_done_at as string | null | undefined) ?? null), manual: false });
  }
  const started = players.filter((p) => startById.get(p.id)!.start);
  const startedIds = started.map((p) => p.id);
  const starts = started.map((p) => startById.get(p.id)!.start!).sort();

  let events: EventRow[] = [];
  let sessions: SessionRow[] = [];
  let sheets: { player_id: string; match_date: string }[] = [];
  let answers: { player_id: string; week_start: string; answer: string }[] = [];
  let reviews: { player_id: string; week_start: string }[] = [];
  if (startedIds.length > 0) {
    const from = starts[0];
    [events, sessions, sheets, answers, reviews] = await Promise.all([
      fetchAll<EventRow>((a, b) =>
        supabase
          .from("event_completions")
          .select("player_id, week_start, event_type")
          .in("player_id", startedIds)
          .eq("status", "done")
          .in("event_type", ["revision_scolaire", "training_basket", "mobilite", "prep_physique"])
          .gte("week_start", from)
          .order("id")
          .range(a, b)
      ),
      fetchAll<SessionRow>((a, b) =>
        supabase
          .from("session_completions")
          .select("player_id, updated_at, assignment:session_assignments(session:library_sessions(pole))")
          .in("player_id", startedIds)
          .eq("status", "done")
          .gte("updated_at", `${addDays(from, -1)}T00:00:00Z`)
          .order("id")
          .range(a, b) as unknown as PromiseLike<{ data: SessionRow[] | null }>
      ),
      fetchAll<{ player_id: string; match_date: string }>((a, b) =>
        supabase
          .from("match_stats")
          .select("player_id, match_date")
          .in("player_id", startedIds)
          .gte("match_date", from)
          .order("id")
          .range(a, b)
      ),
      fetchAll<{ player_id: string; week_start: string; answer: string }>((a, b) =>
        supabase
          .from("match_weekend_answers")
          .select("player_id, week_start, answer")
          .in("player_id", startedIds)
          .gte("week_start", from)
          .order("week_start")
          .order("player_id")
          .range(a, b)
      ),
      fetchAll<{ player_id: string; week_start: string }>((a, b) =>
        supabase
          .from("weekly_reviews")
          .select("player_id, week_start")
          .in("player_id", startedIds)
          .gte("week_start", from)
          .order("id")
          .range(a, b)
      ),
    ]);
  }

  // ---- ce que le joueur a fait, rangé par joueur : la semaine (lundi) de chaque fait
  const lists = new Map<string, string[]>();
  const add = (key: string, week: string) => {
    const l = lists.get(key);
    if (l) l.push(week);
    else lists.set(key, [week]);
  };
  const list = (key: string) => lists.get(key) ?? [];
  const weekOfIso = (iso: string) => weekStartOf(parisNow(new Date(iso)).date);
  const EVENT_ITEM: Record<string, IntegrationItemKey> = {
    revision_scolaire: "revision",
    training_basket: "training",
    mobilite: "mobilite",
    prep_physique: "prepa",
  };
  const POLE_ITEM: Record<string, IntegrationItemKey> = { routine: "routine", basket: "training", physique: "prepa" };
  // pointages du planning et séances validées : comptent pour l'étape en cours à ce moment-là
  for (const e of events) add(`${e.player_id}|plan|${EVENT_ITEM[e.event_type]}`, e.week_start);
  for (const s of sessions) {
    const pole = one(one(s.assignment)?.session)?.pole;
    if (pole && POLE_ITEM[pole]) add(`${s.player_id}|plan|${POLE_ITEM[pole]}`, weekOfIso(s.updated_at));
  }
  // validations du joueur sur son accueil : rattachées à leur étape
  for (const t of taps ?? []) add(`${t.player_id}|tap|${t.week}|${t.item}`, weekOfIso(t.created_at as string));
  for (const m of sheets) add(`${m.player_id}|sheet`, weekStartOf(m.match_date));
  for (const a of answers) if (a.answer !== "tomorrow") add(`${a.player_id}|answer`, a.week_start);
  for (const r of reviews) add(`${r.player_id}|bilan`, r.week_start);

  const manualOf = new Map<string, { state: string; week: string }>();
  for (const c of checks ?? []) {
    manualOf.set(`${c.player_id}|${c.week}|${c.item}`, {
      state: c.state as string,
      week: weekOfIso(c.updated_at as string),
    });
  }

  const thisWeek = currentWeekStart();
  const later = (a: string, b: string) => (a > b ? a : b);

  for (const p of players) {
    const { start, manual } = startById.get(p.id)!;
    if (!start) {
      result[p.id] = { start: null, startManual: false, weeks: [] };
      continue;
    }
    const kickoffAt = (settingById.get(p.id)?.kickoff_done_at as string | null | undefined) ?? null;
    const sheetWeeks = new Set(list(`${p.id}|sheet`));
    const answerWeeks = new Set(list(`${p.id}|answer`));

    let stepStart = start;
    let open = true; // les étapes précédentes sont toutes validées
    const weeks: IntegrationWeek[] = INTEGRATION_WEEKS.map((tpl, i) => {
      const extras = (Object.keys(INTEGRATION_ITEMS) as IntegrationItemKey[]).filter(
        (k) => !tpl.items.includes(k) && manualOf.has(`${p.id}|${i + 1}|${k}`)
      );
      // les habitudes ajoutées se rangent avant la feuille de match et le bilan
      const keys = [...tpl.items.slice(0, -2), ...extras, ...tpl.items.slice(-2)];
      const S = stepStart;
      const reached = open && S <= thisWeek;

      // pour chaque case : les semaines (≥ S) où quelque chose a compté, et la décision du staff
      const built = keys.map((key) => {
        const check = manualOf.get(`${p.id}|${i + 1}|${key}`);
        const state: IntegrationManual = check?.state === "done" || check?.state === "undone" ? check.state : null;
        const tapWeeks = list(`${p.id}|tap|${i + 1}|${key}`).map((w) => later(w, S));
        let facts: string[] = [];
        let note: string | null = null;
        if (reached) {
          if (key === "visio") {
            if (kickoffAt) facts = [later(weekOfIso(kickoffAt), S)];
          } else if (key === "bilan") {
            facts = list(`${p.id}|bilan`).filter((w) => w >= S).sort().slice(0, 1);
          } else if (key === "match") {
            for (let w = S; w <= thisWeek; w = addDays(w, 7)) {
              const why = sheetWeeks.has(w)
                ? ""
                : answerWeeks.has(w)
                  ? "pas de match ce week-end"
                  : !isMatchPeriod(addDays(w, 5))
                    ? "pas de championnat cette semaine"
                    : null;
              if (why !== null) {
                facts = [w];
                note = why || null;
                break;
              }
            }
          } else {
            facts = [...tapWeeks, ...list(`${p.id}|plan|${key}`).filter((w) => w >= S)].sort();
          }
        }
        const need = INTEGRATION_ITEMS[key].need;
        const doneWeek =
          state === "done" ? later(check!.week, S) : state === "undone" ? null : (facts[need - 1] ?? null);
        return { key, need, facts, note, state, taps: tapWeeks.length, doneWeek, extra: !tpl.items.includes(key) };
      });

      const complete = reached && built.every((b) => b.doneWeek !== null);
      const completedOn = complete ? built.reduce((m, b) => later(m, b.doneWeek!), S) : null;
      const phase: IntegrationWeek["phase"] = !open ? "locked" : !reached ? "upcoming" : complete ? "done" : "current";
      const items: IntegrationItem[] = built.map((b) => ({
        key: b.key,
        need: b.need,
        // une étape validée ne garde que ce qui a compté jusqu'à sa validation
        count: Math.min(b.need, completedOn ? b.facts.filter((w) => w <= completedOn).length : b.facts.length),
        taps: b.taps,
        note: b.note,
        manual: b.state,
        extra: b.extra,
      }));
      const week: IntegrationWeek = {
        start: open ? S : null,
        phase,
        weeksOn: phase === "current" ? Math.floor(daysBetween(S, thisWeek) / 7) + 1 : phase === "done" ? Math.floor(daysBetween(S, completedOn!) / 7) + 1 : 0,
        items,
      };
      if (completedOn) stepStart = addDays(completedOn, 7);
      else open = false;
      return week;
    });
    result[p.id] = { start, startManual: manual, weeks };
  }
  return result;
}
