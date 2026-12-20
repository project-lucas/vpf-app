import { getCachedUser } from "@/lib/supabase/server";
import { parisNow } from "@/lib/dates";
import { computeMatchRecords } from "@/lib/gamification";
import { moisDe } from "@/lib/jeu/assurer-challenges";
import { getActes, getEtatJeu } from "@/lib/jeu/etat";
import { getParticipation } from "@/lib/jeu/records";
import { ChallengesView } from "@/components/challenges/ChallengesView";

export const metadata = { title: "Challenges — VPF" };
export const dynamic = "force-dynamic";

export default async function ChallengesPage() {
  const user = await getCachedUser();
  if (!user) return null;
  const { date } = parisNow();
  const mois = moisDe(date);
  const [etat, actes, participation] = await Promise.all([
    getEtatJeu(user.id),
    getActes(user.id),
    getParticipation(mois),
  ]);
  const [annee, m, jour] = date.split("-").map(Number);
  const joursDuMois = new Date(Date.UTC(annee, m, 0)).getUTCDate();

  return (
    <ChallengesView
      mois={new Date(`${mois}T12:00:00Z`).toLocaleDateString("fr-FR", { month: "long", timeZone: "UTC" })}
      joursRestants={joursDuMois - jour + 1}
      challenges={etat.challenges.filter((c) => moisDe(c.challenge.month) === mois)}
      participation={participation}
      recordsMatch={computeMatchRecords(actes.matchs)}
    />
  );
}
