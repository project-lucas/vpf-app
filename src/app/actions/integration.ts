"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAuthProfile } from "@/lib/auth";
import { getIntegrationRows } from "@/lib/integration-data";
import { INTEGRATION_ITEMS, integrationProgress, type IntegrationItemKey } from "@/lib/integration";
import type { ActionResult } from "@/lib/types";

/**
 * Le joueur valide (ou annule) une habitude de sa semaine d'intégration,
 * depuis la carte de son accueil. On ne touche qu'à l'étape en cours, relue
 * côté serveur : pas de validation d'avance, pas de retour sur une semaine
 * déjà validée. Écriture en service_role (table non accordée aux clients).
 */
export async function validateIntegrationTask(item: IntegrationItemKey, done: boolean): Promise<ActionResult> {
  if (!(item in INTEGRATION_ITEMS) || !INTEGRATION_ITEMS[item].self) {
    return { ok: false, error: "Cette tâche se valide toute seule." };
  }
  const { supabase, profile } = await getAuthProfile();
  if (!profile || profile.role !== "player") return { ok: false, error: "Réservé au joueur." };

  const { data: me } = await supabase.from("players").select("id").eq("id", profile.id).maybeSingle();
  if (!me) return { ok: false, error: "Fiche joueur introuvable." };
  const row = (await getIntegrationRows(supabase, [{ id: me.id as string }]))[
    me.id as string
  ];
  const progress = row ? integrationProgress(row) : null;
  const step = progress && progress.currentIndex >= 0 ? row.weeks[progress.currentIndex] : null;
  if (!step || step.phase !== "current") return { ok: false, error: "Rien à valider pour l'instant." };
  const current = step.items.find((it) => it.key === item);
  if (!current) return { ok: false, error: "Cette tâche n'est pas au programme de ta semaine." };

  const week = progress!.currentIndex + 1;
  const admin = createAdminClient();
  if (done) {
    if (current.count >= current.need) return { ok: true };
    const { error } = await admin.from("integration_validations").insert({ player_id: me.id, week, item });
    if (error) return { ok: false, error: "Validation impossible, réessaie." };
  } else {
    if (current.taps === 0) return { ok: true };
    const { data: last } = await admin
      .from("integration_validations")
      .select("id")
      .eq("player_id", me.id)
      .eq("week", week)
      .eq("item", item)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (last) {
      const { error } = await admin.from("integration_validations").delete().eq("id", last.id);
      if (error) return { ok: false, error: "Annulation impossible, réessaie." };
    }
  }
  revalidatePath("/planning");
  revalidatePath("/coach");
  return { ok: true };
}
