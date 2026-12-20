import { createClient } from "@/lib/supabase/server";
import { parisNow } from "@/lib/dates";
import { cibleSeance } from "@/lib/jeu/radar";
import { ProgrammeView, type SeanceJoueur } from "./ProgrammeView";
import type { SessionPole } from "@/lib/types";

/**
 * « Mon programme » : les séances préparées par le coach, rangées par JOUR de la
 * semaine (0035). Une séance sans jour (affectation d'avant la migration) n'est
 * pas affichée : le coach la voit « à replacer » dans la fiche du joueur.
 */
export async function AssignedSessionsList({ initialDay }: { initialDay?: number }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [{ data: assignments }, { data: notes }, { data: playerRow }] = await Promise.all([
    supabase
      .from("session_assignments")
      .select("*, session:library_sessions!inner(*), completion:session_completions(*)")
      .eq("player_id", user.id)
      .is("removed_at", null)
      .not("weekday", "is", null)
      .order("order_index"),
    supabase.from("visible_notes").select("pole, content").eq("player_id", user.id),
    supabase
      .from("players")
      .select("coach:profiles!players_coach_id_fkey(first_name, last_name)")
      .eq("id", user.id)
      .maybeSingle(),
  ]);

  const coach = playerRow
    ? ((Array.isArray(playerRow.coach) ? playerRow.coach[0] : playerRow.coach) as {
        first_name: string | null;
        last_name: string | null;
      } | null)
    : null;

  const seances: SeanceJoueur[] = (assignments ?? []).map((a) => {
    const session = Array.isArray(a.session) ? a.session[0] : a.session;
    return {
      ...a,
      session,
      completion: Array.isArray(a.completion) ? (a.completion[0] ?? null) : a.completion,
      ...cibleSeance(session.id, session.pole),
    };
  });

  return (
    <ProgrammeView
      seances={seances}
      notes={(notes ?? []) as { pole: SessionPole; content: string }[]}
      coach={[coach?.first_name, coach?.last_name?.[0] && `${coach.last_name[0]}.`].filter(Boolean).join(" ")}
      todayWeekday={parisNow().isoWeekday}
      initialDay={initialDay}
    />
  );
}
