"use client";

import { useState } from "react";
import { FeuilleMatch } from "@/components/match/FeuilleMatch";
import type { MatchRecords } from "@/lib/gamification";
import { TuileAction } from "./TuileAction";

/**
 * Tuile « Ma feuille de match » (bas de l'écran Planning), à côté du bilan.
 * Elle se signale le week-end tant que rien n'est rempli (`remind`).
 */
export function MatchSheetLauncher({
  records,
  hasMatch,
  remind,
}: {
  records?: MatchRecords;
  /** au moins une feuille saisie cette semaine (coche) */
  hasMatch: boolean;
  remind: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <TuileAction
        illu="match"
        titre="Ma feuille de match"
        fait={hasMatch}
        rappel={remind}
        onClick={() => setOpen(true)}
      />
      <FeuilleMatch open={open} onClose={() => setOpen(false)} records={records} />
    </>
  );
}
