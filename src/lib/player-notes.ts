import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Les notes privées d'un joueur (`coach_notes`) telles que l'accueil les
 * montre sous l'icône feuille « À savoir » : ce qu'un membre du staff doit
 * transmettre aux autres (infos de la visio de vente, contexte familial…).
 * Les mêmes notes vivent dans la fiche, onglet Fiche › Notes privées.
 *
 * Volontairement hors de `HomeRow` : ces lignes-là nourrissent aussi le brief
 * du matin et Jarvis, qui n'ont pas à recevoir toutes les notes d'un groupe.
 */
export interface StaffNote {
  id: string;
  content: string;
  /** ISO, de la plus récente à la plus ancienne dans la liste */
  at: string;
  /** prénom de l'auteur, null si la RLS ne donne pas son profil */
  authorName: string | null;
}

/** Les notes de ces joueurs, lues sous RLS (staff du joueur et admins). */
export async function getNotesByPlayer(
  supabase: SupabaseClient,
  playerIds: string[]
): Promise<Record<string, StaffNote[]>> {
  const byPlayer: Record<string, StaffNote[]> = {};
  if (playerIds.length === 0) return byPlayer;
  const { data } = await supabase
    .from("coach_notes")
    .select("id, player_id, content, created_at, author:profiles!coach_notes_author_id_fkey(first_name)")
    .in("player_id", playerIds)
    .order("created_at", { ascending: false });
  for (const n of data ?? []) {
    const author = (Array.isArray(n.author) ? n.author[0] : n.author) as { first_name: string } | null;
    (byPlayer[n.player_id as string] ??= []).push({
      id: n.id as string,
      content: n.content as string,
      at: n.created_at as string,
      authorName: author?.first_name ?? null,
    });
  }
  return byPlayer;
}
