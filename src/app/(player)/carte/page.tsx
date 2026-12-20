import { createClient, getCachedUser } from "@/lib/supabase/server";
import { formatDateFr } from "@/lib/dates";
import { canUseHygiene } from "@/lib/offers";
import { computeHygieneAverages } from "@/lib/hygiene";
import { getEtatJeu } from "@/lib/jeu/etat";
import { MaCarte } from "@/components/jeu/MaCarte";
import type { HygieneLog, HygieneVideo, PlayerGoal } from "@/lib/types";

export const metadata = { title: "Ma carte — VPF" };
export const dynamic = "force-dynamic";

/**
 * « Ma carte » : la carte du joueur, ses niveaux dans les six domaines, et le
 * suivi d'hygiène de vie (offre formation) qui nourrit l'un d'eux.
 */
export default async function CartePage() {
  const user = await getCachedUser();
  if (!user) return null;
  const supabase = await createClient();

  const [etat, { data: profile }, { data: player }, { data: logs }, { data: videos }, { data: objectifs }] =
    await Promise.all([
      getEtatJeu(user.id),
      supabase
        .from("profiles")
        .select("first_name, last_name, avatar_url")
        .eq("id", user.id)
        .maybeSingle(),
      supabase.from("players").select("club, category").eq("id", user.id).maybeSingle(),
      supabase
        .from("hygiene_logs")
        .select("*")
        .eq("player_id", user.id)
        .order("log_date", { ascending: false }),
      // vidéos éducatives activées par le coach : la RLS ne renvoie que les siennes
      supabase.from("hygiene_videos").select("*").order("category").order("title"),
      supabase
        .from("player_goals")
        .select("*")
        .eq("player_id", user.id)
        .order("created_at", { ascending: false }),
    ]);

  const historique = (logs ?? []) as HygieneLog[];
  const mois = etat.aujourdhui.slice(0, 7);

  return (
    <MaCarte
      prenom={profile?.first_name ?? ""}
      nom={profile?.last_name ?? ""}
      avatarUrl={profile?.avatar_url ?? null}
      position={etat.position}
      club={player?.club ?? null}
      categorie={player?.category ?? null}
      note={etat.radar.note}
      tendance={etat.radar.tendance}
      niveaux={etat.niveaux}
      challenges={
        etat.challenges.filter((c) => c.challenge.month.slice(0, 7) === mois && !c.reussi).length
      }
      objectifs={(objectifs ?? []) as PlayerGoal[]}
      hygiene={
        canUseHygiene(etat.offer)
          ? {
              date: etat.aujourdhui,
              dateLabel: formatDateFr(etat.aujourdhui),
              log: historique.find((l) => l.log_date === etat.aujourdhui) ?? null,
              moyennes: computeHygieneAverages(historique),
              videos: (videos ?? []) as HygieneVideo[],
            }
          : null
      }
    />
  );
}
