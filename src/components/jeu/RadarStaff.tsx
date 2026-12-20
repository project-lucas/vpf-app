"use client";

import { AXE } from "@/lib/jeu/axes";
import type { Niveaux } from "@/lib/jeu/niveaux";
import type { Radar } from "@/lib/jeu/radar";
import { RadarDessin } from "./RadarDessin";
import { pointesNiveaux } from "./RadarJoueur";

/**
 * Les niveaux du joueur, en lecture pour le staff : les mêmes six domaines que
 * dans sa « Ma carte ». Un niveau ne redescend jamais ; c'est la mesure des six
 * dernières semaines (`radar`), dessous, qui dit où il lâche.
 */
export function RadarStaff({ niveaux, radar }: { niveaux: Niveaux; radar: Radar }) {
  const enBaisse = radar.axes
    .filter((a) => a.tendance <= -5)
    .sort((a, b) => a.tendance - b.tendance);
  return (
    <>
      <div className="flex items-end justify-between gap-3">
        <p className="text-[13px] leading-snug text-navy-500">
          Ses niveaux, comme il les voit dans « Ma carte ». Ils montent avec l&apos;XP de chaque domaine.
        </p>
        <p className="shrink-0 text-right">
          <span className="font-display block text-[34px] font-extrabold leading-none text-navy-900">{radar.note}</span>
          <span className="text-[12px] text-navy-400">note de sa carte</span>
        </p>
      </div>
      <div className="pb-8 pt-7">
        <RadarDessin titre="Ses niveaux" points={pointesNiveaux(niveaux)} />
      </div>
      <p className="text-[13px] text-navy-500">
        Travail des six dernières semaines, sur 99 :{" "}
        {radar.axes.map((a) => `${AXE[a.key].court} ${a.score}`).join(", ")}.
      </p>
      {enBaisse.length > 0 && (
        <p className="mt-1.5 text-sm font-semibold text-danger">
          En baisse sur une semaine :{" "}
          {enBaisse.map((a) => `${AXE[a.key].court} (${a.tendance})`).join(", ")}.
        </p>
      )}
    </>
  );
}
