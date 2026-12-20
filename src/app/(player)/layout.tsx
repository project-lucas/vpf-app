import { createClient, getCachedUser } from "@/lib/supabase/server";
import { daysBetween, parisNow } from "@/lib/dates";
import { hasFamilyUnread } from "@/lib/conversations";
import { CHECKIN_INTERVAL_DAYS } from "@/lib/constants";
import { getPlayerGates, type DueMatch, type DueReview } from "@/lib/player-gates";
import { getEtatJeu } from "@/lib/jeu/etat";
import { JeuProvider } from "@/components/jeu/Jeu";
import { BarreHaut } from "@/components/jeu/BarreHaut";
import { NavJoueur } from "@/components/jeu/NavJoueur";
import { CheckinModal } from "@/components/CheckinModal";
import { PlayerGates } from "@/components/PlayerGates";
import { PushPrompt } from "@/components/PushPrompt";
import { InstallPrompt } from "@/components/InstallPrompt";
import type { CheckinQuestion } from "@/lib/types";

/**
 * La coque du joueur : barre du haut (menu, niveau, série), contenu, cinq
 * onglets illustrés. L'état du jeu est calculé ici une fois par rendu et
 * partagé avec les pages (`getEtatJeu` est mis en cache par requête).
 */
export default async function PlayerLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const user = await getCachedUser();
  // session non vérifiable à l'instant (voir middleware) : la page s'affiche nue
  if (!user) return <div className="ed min-h-dvh w-full bg-paper">{children}</div>;

  const [
    etat,
    { data: lastCheckin },
    { data: profile },
    { data: annonces },
    { data: lectures },
    nonLu,
    gates,
  ] = await Promise.all([
    getEtatJeu(user.id),
    supabase
      .from("checkins")
      .select("question, created_at")
      .eq("player_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("profiles")
      .select("first_name, last_name, avatar_url, notifications_enabled")
      .eq("id", user.id)
      .maybeSingle(),
    // messages du club : la RLS filtre déjà selon l'offre du joueur
    supabase.from("announcements").select("id"),
    supabase.from("announcement_reads").select("announcement_id").eq("user_id", user.id),
    // messagerie : du non-lu dans l'un de ses fils (0048)
    hasFamilyUnread(supabase, user.id, user.id),
    getPlayerGates(supabase, user.id),
  ]);

  // les portes (0043) : bilan de la semaine, feuille de match — bloquantes
  const dueReview: DueReview | null = gates.review;
  const dueMatch: DueMatch | null = gates.match;

  const lues = new Set((lectures ?? []).map((r) => r.announcement_id));
  const annoncesNonLues = (annonces ?? []).filter((a) => !lues.has(a.id)).length;

  // date Paris du dernier check-in : created_at est en UTC, sa date tronquée
  // ferait revenir le pop-up un jour trop tôt pour un check-in fait après minuit
  const daysSince = lastCheckin
    ? daysBetween(parisNow(new Date(lastCheckin.created_at)).date, parisNow().date)
    : Infinity;
  // une porte à la fois, et on alterne les deux questions de la V1
  const checkinQuestion: CheckinQuestion | null =
    daysSince >= CHECKIN_INTERVAL_DAYS && !dueReview && !dueMatch
      ? lastCheckin?.question === "energy"
        ? "pain"
        : "energy"
      : null;

  const duMois = etat.challenges.filter(
    (c) => c.challenge.month.slice(0, 7) === etat.aujourdhui.slice(0, 7)
  );

  return (
    <JeuProvider
      joueurId={user.id}
      xp={etat.xp.xp}
      niveaux={etat.niveaux.map((n) => n.level).join(",")}
      serie={etat.serie}
      serieFaite={etat.serieFaite}
    >
      {/* overflow-x-clip : coupe les débordements décoratifs sans créer de
          conteneur de défilement (la barre du haut reste collante) */}
      <div className="ed ed-terrain min-h-dvh w-full overflow-x-clip">
        <BarreHaut
          meilleureSerie={etat.meilleureSerie}
          infos={{
            prenom: profile?.first_name ?? "",
            nom: profile?.last_name ?? "",
            avatarUrl: profile?.avatar_url ?? null,
            position: etat.position,
            note: etat.radar.note,
            annoncesNonLues,
            challenges: duMois.length
              ? { faits: duMois.filter((c) => c.reussi).length, total: duMois.length }
              : null,
          }}
        />
        <main className="mx-auto w-full max-w-3xl px-4 pb-32 pt-5 sm:px-6">{children}</main>
        {/* les portes (0043/0044), une à la fois : le bilan d'abord, puis la
            feuille de match ; le check-in seulement quand rien n'attend */}
        {dueReview || dueMatch ? (
          <PlayerGates review={dueReview} match={dueMatch} />
        ) : (
          checkinQuestion && <CheckinModal question={checkinQuestion} />
        )}
        {/* ?? true : aligné sur le défaut de la colonne (0001) */}
        <PushPrompt notificationsEnabled={profile?.notifications_enabled ?? true} />
        <InstallPrompt />
        <NavJoueur nonLu={nonLu} />
      </div>
    </JeuProvider>
  );
}
