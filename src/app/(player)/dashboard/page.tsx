import { getCachedUser } from "@/lib/supabase/server";
import { parisNow, seasonLabel } from "@/lib/dates";
import { SEASON_START } from "@/lib/constants";
import { computeMatchRecords } from "@/lib/gamification";
import { getActes, getEtatJeu } from "@/lib/jeu/etat";
import { getTrophees } from "@/lib/jeu/trophees";
import { summarizeShooting } from "@/lib/shooting-zones";
import { StatsView, type VueStats } from "@/components/stats/StatsView";

const VUES: readonly string[] = ["matchs", "tirs", "challenges", "trophees"] satisfies VueStats[];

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
  // « travail » : l'ancien nom de la vue, encore dans des liens
  const demandee = vue === "travail" ? "challenges" : vue;
  const [actes, etat, badges] = await Promise.all([
    getActes(user.id),
    getEtatJeu(user.id),
    getTrophees(user.id),
  ]);
  const today = parisNow().date;

  return (
    <StatsView
      joueurId={user.id}
      saison={seasonLabel(today, SEASON_START)}
      matchs={actes.matchs}
      records={computeMatchRecords(actes.matchs)}
      tirs={summarizeShooting(actes.matchs)}
      challenges={etat.challenges}
      mois={today.slice(0, 7)}
      badges={badges}
      vueInitiale={demandee && VUES.includes(demandee) ? (demandee as VueStats) : "matchs"}
      cinqInitial={vue === "cinq"}
    />
  );
}
