import { createClient, getCachedUser } from "@/lib/supabase/server";
import { parisNow, seasonLabel } from "@/lib/dates";
import { SEASON_START } from "@/lib/constants";
import { computeMatchRecords } from "@/lib/gamification";
import { getActes, getEtatJeu } from "@/lib/jeu/etat";
import { semaineEnCours, suiviActivites, xpParSemaine } from "@/lib/jeu/stats";
import { getTrophees } from "@/lib/jeu/trophees";
import { summarizeShooting } from "@/lib/shooting-zones";
import { StatsView } from "@/components/stats/StatsView";
import type { PlayerGoal } from "@/lib/types";

export const metadata = { title: "Stats — VPF" };
export const dynamic = "force-dynamic";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ vue?: string }>;
}) {
  const user = await getCachedUser();
  if (!user) return null;
  const { vue } = await searchParams;
  const supabase = await createClient();
  const [actes, etat, badges, { data: objectifs }] = await Promise.all([
    getActes(user.id),
    getEtatJeu(user.id),
    getTrophees(user.id),
    supabase
      .from("player_goals")
      .select("*")
      .eq("player_id", user.id)
      .order("created_at", { ascending: false }),
  ]);
  const today = parisNow().date;

  return (
    <StatsView
      joueurId={user.id}
      saison={seasonLabel(today, SEASON_START)}
      today={today}
      matchs={actes.matchs}
      records={computeMatchRecords(actes.matchs)}
      tirs={summarizeShooting(actes.matchs)}
      semaine={semaineEnCours(actes)}
      xpSemaines={xpParSemaine(actes, etat)}
      objectifs={(objectifs ?? []) as PlayerGoal[]}
      badges={badges}
      activites={suiviActivites(actes)}
      vueInitiale={vue === "tirs" || vue === "cinq" ? vue : "saison"}
    />
  );
}
