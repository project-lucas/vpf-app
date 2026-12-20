"use server";

import { revalidatePath } from "next/cache";
import { getAuthProfile } from "@/lib/auth";
import { isKickoffReady, startKickoff } from "@/lib/kickoff";
import type { ActionResult } from "@/lib/types";

/**
 * « Proposer » dans la colonne Visio départ : envoie (ou renvoie) au joueur le
 * message qui demande un créneau. Pour les joueurs arrivés avant
 * l'automatisation, ou quand Jarvis a passé la main.
 */
export async function proposeKickoff(playerId: string): Promise<ActionResult> {
  const { profile } = await getAuthProfile();
  if (!profile || profile.role !== "admin") return { ok: false, error: "Réservé aux admins." };
  if (!isKickoffReady()) return { ok: false, error: "Google Agenda pas encore branché." };
  const sent = await startKickoff(playerId, { restart: true });
  if (!sent) return { ok: false, error: "Message non envoyé." };
  revalidatePath("/coach");
  return { ok: true };
}
