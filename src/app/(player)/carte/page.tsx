import { createClient, getCachedUser } from "@/lib/supabase/server";
import { formatDateFr } from "@/lib/dates";
import { canUseHygiene } from "@/lib/offers";
import { computeHygieneAverages } from "@/lib/hygiene";
import { getEtatJeu } from "@/lib/jeu/etat";
import { CarteJoueur } from "@/components/jeu/CarteJoueur";
import { RadarJoueur } from "@/components/jeu/RadarJoueur";
import { HygieneJoueur } from "@/components/hygiene/HygieneJoueur";
import type { HygieneLog, HygieneVideo } from "@/lib/types";

export const metadata = { title: "Ma carte — VPF" };
export const dynamic = "force-dynamic";

/**
 * « Ma carte » : la carte du joueur, son radar, et le suivi d'hygiène de vie
 * (offre formation) qui en nourrit un axe. Remplace l'ancien onglet Hygiène.
 */
export default async function CartePage() {
  const user = await getCachedUser();
  if (!user) return null;
  const supabase = await createClient();

  const [etat, { data: profile }, { data: player }, { data: logs }, { data: videos }] =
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
    ]);

  const hygiene = canUseHygiene(etat.offer);
  const historique = (logs ?? []) as HygieneLog[];

  return (
    <div className="space-y-9">
      <CarteJoueur
        prenom={profile?.first_name ?? ""}
        nom={profile?.last_name ?? ""}
        avatarUrl={profile?.avatar_url ?? null}
        position={etat.position}
        club={player?.club ?? null}
        categorie={player?.category ?? null}
        note={etat.radar.note}
        tendance={etat.radar.tendance}
      />
      <RadarJoueur radar={etat.radar} position={etat.position} hygieneOuverte={hygiene} />
      {hygiene && (
        <HygieneJoueur
          aujourdhui={etat.aujourdhui}
          dateLabel={formatDateFr(etat.aujourdhui)}
          log={historique.find((l) => l.log_date === etat.aujourdhui) ?? null}
          moyennes={computeHygieneAverages(historique)}
          videos={(videos ?? []) as HygieneVideo[]}
        />
      )}
    </div>
  );
}
