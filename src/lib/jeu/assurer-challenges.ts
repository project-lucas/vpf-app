import type { SupabaseClient } from "@supabase/supabase-js";
import { parisNow } from "@/lib/dates";
import { challengesParDefaut } from "./catalogue-challenges";

/** Premier jour du mois d'une date (« 2026-12-20 » → « 2026-12-01 »). */
export const moisDe = (date: string) => `${date.slice(0, 7)}-01`;

export function moisSuivant(mois: string): string {
  const [y, m] = mois.split("-").map(Number);
  return m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
}

/**
 * Pose les quatre challenges du mois (et du suivant, pour que le staff puisse
 * les revoir) s'ils n'existent pas. Ne touche jamais à un challenge en place.
 */
export async function assurerChallenges(client: SupabaseClient): Promise<void> {
  const mois = moisDe(parisNow().date);
  const { data } = await client
    .from("challenges")
    .select("month, kind")
    .gte("month", mois)
    .lte("month", moisSuivant(mois));
  if (!data || data.length >= 8) return; // null : migration 0057 pas encore passée
  const deja = new Set(data.map((c) => `${c.month}|${c.kind}`));
  const manquants = [mois, moisSuivant(mois)]
    .flatMap(challengesParDefaut)
    .filter((c) => !deja.has(`${c.month}|${c.kind}`));
  await client
    .from("challenges")
    .upsert(manquants, { onConflict: "month,kind", ignoreDuplicates: true });
}
