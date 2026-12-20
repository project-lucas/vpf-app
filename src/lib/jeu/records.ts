import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { RecordVpf } from "./challenges";

/** Les records du centre (fonction SQL : prénom + initiale, joueurs actifs). */
export const getRecordsVpf = cache(async (): Promise<RecordVpf[]> => {
  const { data } = await (await createClient()).rpc("vpf_records");
  return ((data ?? []) as (Omit<RecordVpf, "valeur"> & { valeur: number | string })[]).map((r) => ({
    ...r,
    valeur: Number(r.valeur),
  }));
});

export interface Participation {
  participants: number;
  reussites: number;
}

/** Combien de joueurs ont tenté et réussi chaque challenge du mois. */
export async function getParticipation(mois: string): Promise<Record<string, Participation>> {
  const { data } = await (await createClient()).rpc("challenge_participation", { p_month: mois });
  return Object.fromEntries(
    ((data ?? []) as ({ challenge_id: string } & Participation)[]).map((l) => [
      l.challenge_id,
      { participants: l.participants, reussites: l.reussites },
    ])
  );
}
