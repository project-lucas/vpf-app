"use client";

import { AXE } from "@/lib/jeu/axes";
import type { Radar } from "@/lib/jeu/radar";
import { RadarDessin } from "./RadarDessin";

/**
 * Le radar de la carte du joueur, en lecture pour le staff : les mêmes six
 * domaines et la même note que le joueur voit dans « Ma carte ».
 */
export function RadarStaff({ radar }: { radar: Radar }) {
  const baisse = [...radar.axes].sort((a, b) => a.tendance - b.tendance)[0];
  return (
    <>
      <div className="flex items-end justify-between gap-3">
        <p className="text-[13px] leading-snug text-navy-500">
          Le travail fourni sur six semaines. En pointillé, la semaine dernière.
        </p>
        <p className="shrink-0 text-right">
          <span className="font-display block text-[34px] font-extrabold leading-none text-navy-900">{radar.note}</span>
          <span className="text-[12px] text-navy-400">note de sa carte</span>
        </p>
      </div>
      <div className="pb-3 pt-7">
        <RadarDessin
          titre="Travail fourni"
          points={radar.axes.map((a) => ({
            key: a.key,
            label: AXE[a.key].court,
            illu: AXE[a.key].illu,
            couleur: AXE[a.key].couleur,
            encre: AXE[a.key].encre,
            score: a.score,
            avant: a.score - a.tendance,
          }))}
        />
      </div>
      {baisse.tendance <= -5 && (
        <p className="text-sm font-semibold text-danger">
          {AXE[baisse.key].court} : {Math.abs(baisse.tendance)} points perdus en une semaine.
        </p>
      )}
    </>
  );
}
