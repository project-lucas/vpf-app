import { redirect } from "next/navigation";

/**
 * Les challenges du mois vivent dans une fenêtre (`ChallengesProvider`, posé
 * par la coque) : cette adresse, celle des anciennes notifications, y renvoie.
 */
export default function ChallengesPage() {
  redirect("/planning#challenges");
}
