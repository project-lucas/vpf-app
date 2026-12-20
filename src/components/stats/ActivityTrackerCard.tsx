"use client";

import { HabitHeatmap } from "@/components/habits/HabitHeatmap";
import { Illu } from "@/components/jeu/Illu";
import type { SuiviActivite } from "@/lib/jeu/stats";

/** Une activité du planning et son année : un carré plein par jour tenu. */
export function ActivityTrackerCard({ suivi, today }: { suivi: SuiviActivite; today: string }) {
  const mois = suivi.jours.filter((d) => d.startsWith(today.slice(0, 7))).length;
  return (
    <div className="py-4">
      <div className="mb-3 flex items-center gap-3">
        <Illu nom={suivi.illu} taille={44} />
        <div className="min-w-0 flex-1">
          <p className="ed-value truncate text-[20px]">{suivi.label}</p>
          <p className="mt-1 text-[13px] text-meta">
            {suivi.jours.length} {suivi.jours.length > 1 ? "jours" : "jour"} au total, {mois} ce mois-ci
          </p>
        </div>
      </div>
      <HabitHeatmap
        checkDates={new Set(suivi.jours)}
        colorHex={suivi.couleur}
        today={today}
        readOnly
        showMonthLabels
      />
    </div>
  );
}
