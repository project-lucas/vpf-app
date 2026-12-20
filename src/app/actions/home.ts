"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAuthProfile, requireStaffProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isoWeekdayOf } from "@/lib/dates";
import { UPSELL_INFO, canHaveUpsells, toOffer, toUpsells, type PlayerUpsell } from "@/lib/offers";
import { INTEGRATION_ITEMS, INTEGRATION_LETTERS, type IntegrationItemKey } from "@/lib/integration";
import { logStaffAction } from "@/lib/journal";
import type { ActionResult } from "@/lib/types";

/**
 * La visio de départ (0045) : un admin coche « faite » dans le tableau de
 * l'accueil. Réservé aux admins — c'est eux qui la font.
 */
export async function setKickoffDone(playerId: string, done: boolean): Promise<ActionResult> {
  const { profile } = await getAuthProfile();
  if (!profile || profile.role !== "admin") {
    return { ok: false, error: "Réservé aux admins." };
  }
  const admin = createAdminClient();
  const { data: updated, error } = await admin
    .from("players")
    .update({
      kickoff_done_at: done ? new Date().toISOString() : null,
      kickoff_done_by: done ? profile.id : null,
    })
    .eq("id", playerId)
    .select("id");
  if (error || !updated || updated.length === 0) {
    return { ok: false, error: "Enregistrement impossible." };
  }

  const { data: p } = await admin
    .from("profiles")
    .select("first_name, last_name")
    .eq("id", playerId)
    .maybeSingle();
  await logStaffAction({
    actorId: profile.id,
    playerId,
    action: "kickoff",
    summary: `${done ? "a validé" : "a annulé"} la visio de départ de ${`${p?.first_name ?? ""} ${p?.last_name ?? ""}`.trim()}`,
  });
  revalidatePath("/coach");
  return { ok: true };
}

/**
 * « Actualiser » sur l'accueil : réécrit tout de suite le brief du matin du
 * groupe affiché (les recommandations repartent de l'état du moment). Ouvert
 * aux admins et au staff du groupe ; compte 20 à 50 s d'appel au modèle.
 */
export async function refreshGroupBrief(groupId: string): Promise<ActionResult & { detail?: string }> {
  const { supabase, profile } = await getAuthProfile();
  if (!profile || (profile.role !== "admin" && profile.role !== "coach")) {
    return { ok: false, error: "Réservé au staff." };
  }
  if (profile.role !== "admin") {
    const { data: member } = await supabase
      .from("group_staff")
      .select("group_id")
      .eq("group_id", groupId)
      .eq("profile_id", profile.id)
      .maybeSingle();
    if (!member) return { ok: false, error: "Réservé au staff de ce groupe." };
  }
  const { generateMorningBriefs } = await import("@/lib/morning-brief");
  const result = await generateMorningBriefs({ groupId, force: true });
  if (!result.ok) {
    const failed = result.results.find((r) => r.status === "error");
    return { ok: false, error: result.error ?? failed?.detail ?? "Les recommandations n'ont pas pu être rafraîchies." };
  }
  revalidatePath("/coach");
  const written = result.results.find((r) => r.status === "written");
  return { ok: true, detail: written?.detail };
}

/** « Théo Martin » pour le journal (service_role : la RLS a déjà tranché). */
async function playerName(playerId: string): Promise<string> {
  const { data } = await createAdminClient()
    .from("profiles")
    .select("first_name, last_name")
    .eq("id", playerId)
    .maybeSingle();
  return `${data?.first_name ?? ""} ${data?.last_name ?? ""}`.trim() || "ce joueur";
}

/**
 * Staff, et un joueur que la RLS me rend (mes groupes, mes référés, tout le
 * club pour un admin) : la lecture sous RLS vaut autorisation, l'écriture se
 * fait ensuite en service_role (colonnes et table non accordées aux clients).
 */
async function staffOnPlayer(
  playerId: string
): Promise<{ ok: true; userId: string; offer: string } | { ok: false; error: string }> {
  const guard = await requireStaffProfile();
  if (!guard.ok) return guard;
  const supabase = await createClient();
  const { data: row } = await supabase.from("players").select("id, offer").eq("id", playerId).maybeSingle();
  if (!row) return { ok: false, error: "Joueur introuvable." };
  return { ok: true, userId: guard.userId, offer: row.offer as string };
}

/**
 * Les options de l'offre Perf (0054) : Agency, Nutrition, Préparation mentale.
 * Le staff les coche dans le tableau de l'accueil ; la liste envoyée remplace
 * la précédente.
 */
export async function setPlayerUpsells(playerId: string, upsells: PlayerUpsell[]): Promise<ActionResult> {
  const clean = toUpsells(upsells);
  const guard = await staffOnPlayer(playerId);
  if (!guard.ok) return guard;
  if (clean.length > 0 && !canHaveUpsells(toOffer(guard.offer))) {
    return { ok: false, error: "Les options ne s'ajoutent qu'à l'offre Perf." };
  }
  const admin = createAdminClient();
  const { error } = await admin.from("players").update({ upsells: clean }).eq("id", playerId);
  if (error) return { ok: false, error: "Enregistrement impossible." };

  await logStaffAction({
    actorId: guard.userId,
    playerId,
    action: "player_upsells",
    summary: `a mis à jour les options de ${await playerName(playerId)} : ${
      clean.length ? clean.map((u) => UPSELL_INFO[u].label).join(", ") : "aucune"
    }`,
  });
  revalidatePath("/coach");
  revalidatePath(`/coach/joueurs/${playerId}`);
  return { ok: true };
}

/**
 * Parcours d'intégration (0054) : le staff tranche une case à la main.
 *  - "done" / "undone" : validé / refusé à la main ;
 *  - "auto" : habitude ajoutée à ce joueur hors parcours, validation calculée ;
 *  - "clear" : on revient au calcul (ou on retire l'habitude ajoutée).
 * La visio de départ ne passe pas par ici : c'est `setKickoffDone`.
 */
export async function setIntegrationCheck(
  playerId: string,
  week: number,
  item: IntegrationItemKey,
  state: "done" | "undone" | "auto" | "clear"
): Promise<ActionResult> {
  if (!Number.isInteger(week) || week < 1 || week > 5 || !(item in INTEGRATION_ITEMS) || item === "visio") {
    return { ok: false, error: "Case inconnue." };
  }
  if (!["done", "undone", "auto", "clear"].includes(state)) return { ok: false, error: "État inconnu." };
  const guard = await staffOnPlayer(playerId);
  if (!guard.ok) return guard;

  const admin = createAdminClient();
  const { error } =
    state === "clear"
      ? await admin.from("integration_checks").delete().eq("player_id", playerId).eq("week", week).eq("item", item)
      : await admin.from("integration_checks").upsert(
          { player_id: playerId, week, item, state, set_by: guard.userId, updated_at: new Date().toISOString() },
          { onConflict: "player_id,week,item" }
        );
  if (error) return { ok: false, error: "Enregistrement impossible." };

  if (state === "done" || state === "undone") {
    await logStaffAction({
      actorId: guard.userId,
      playerId,
      action: "integration_check",
      summary: `${state === "done" ? "a validé" : "a invalidé"} « ${INTEGRATION_ITEMS[item].short} » en semaine ${
        INTEGRATION_LETTERS[week - 1]
      } pour ${await playerName(playerId)}`,
    });
  }
  revalidatePath("/coach");
  return { ok: true };
}

/**
 * Le lundi de la semaine A d'un joueur : le fixer lance (ou décale) son
 * parcours d'intégration ; `null` revient à la date déduite de son arrivée.
 */
export async function setIntegrationStart(playerId: string, start: string | null): Promise<ActionResult> {
  if (start !== null && (!/^\d{4}-\d{2}-\d{2}$/.test(start) || isoWeekdayOf(start) !== 1)) {
    return { ok: false, error: "La semaine A commence un lundi." };
  }
  const guard = await staffOnPlayer(playerId);
  if (!guard.ok) return guard;
  const { error } = await createAdminClient().from("players").update({ integration_start: start }).eq("id", playerId);
  if (error) return { ok: false, error: "Enregistrement impossible." };
  await logStaffAction({
    actorId: guard.userId,
    playerId,
    action: "integration_start",
    summary: start
      ? `a fixé la semaine A de ${await playerName(playerId)} au ${start.slice(8, 10)}/${start.slice(5, 7)}`
      : `a remis la date de départ du parcours de ${await playerName(playerId)}`,
  });
  revalidatePath("/coach");
  return { ok: true };
}
