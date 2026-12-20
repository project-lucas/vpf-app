import { redirect } from "next/navigation";
import { createClient, getCachedUser } from "@/lib/supabase/server";
import { channelId, parseChannelId } from "@/lib/channels";
import { tableauRecords } from "@/lib/jeu/challenges";
import { getActes, getEtatJeu } from "@/lib/jeu/etat";
import { getRecordsVpf } from "@/lib/jeu/records";
import { getTrophees } from "@/lib/jeu/trophees";
import { ProfilView } from "@/components/profil/ProfilView";

export const metadata = { title: "Mon profil — VPF" };
export const dynamic = "force-dynamic";

export default async function ProfilPage({
  searchParams,
}: {
  searchParams: Promise<{ canal?: string }>;
}) {
  const { canal } = await searchParams;
  // la messagerie vivait ici : les notifications déjà envoyées y mènent encore
  if (canal) redirect(`/messages/${encodeURIComponent(channelId(parseChannelId(canal)))}`);
  const user = await getCachedUser();
  if (!user) return null;
  const supabase = await createClient();

  const [{ data: profile }, { data: joueur }, etat, actes, records, badges] = await Promise.all([
    supabase
      .from("profiles")
      .select("first_name, last_name, notifications_enabled, avatar_url")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("players")
      .select(
        "category, position, club, season_goal, level, coach:profiles!players_coach_id_fkey(first_name, last_name)"
      )
      .eq("id", user.id)
      .maybeSingle(),
    getEtatJeu(user.id),
    getActes(user.id),
    getRecordsVpf(),
    getTrophees(user.id),
  ]);
  const coach = (Array.isArray(joueur?.coach) ? joueur.coach[0] : joueur?.coach) as {
    first_name: string;
    last_name: string;
  } | null | undefined;
  const tableau = tableauRecords(records, etat.challenges, actes.matchs);

  return (
    <ProfilView
      prenom={profile?.first_name ?? ""}
      nom={profile?.last_name ?? ""}
      avatarUrl={profile?.avatar_url ?? null}
      coach={coach ? `${coach.first_name} ${coach.last_name}`.trim() : null}
      fiche={{
        category: joueur?.category ?? "",
        position: joueur?.position ?? "",
        club: joueur?.club ?? "",
        season_goal: joueur?.season_goal ?? "",
        level: joueur?.level ?? "",
      }}
      notifications={profile?.notifications_enabled ?? true}
      niveau={etat.xp.level}
      meilleureSerie={etat.meilleureSerie}
      etats={etat.challenges}
      records={[...tableau.match, ...tableau.epreuves]}
      badges={badges}
    />
  );
}
