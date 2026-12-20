import { redirect } from "next/navigation";
import { createClient, getCachedUser } from "@/lib/supabase/server";
import { channelId, parseChannelId } from "@/lib/channels";
import { parisNow } from "@/lib/dates";
import { getActes } from "@/lib/jeu/etat";
import { suiviActivites } from "@/lib/jeu/stats";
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

  const [{ data: profile }, { data: joueur }, actes] = await Promise.all([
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
    getActes(user.id),
  ]);
  const coach = (Array.isArray(joueur?.coach) ? joueur.coach[0] : joueur?.coach) as {
    first_name: string;
    last_name: string;
  } | null | undefined;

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
      activites={suiviActivites(actes)}
      today={parisNow().date}
    />
  );
}
