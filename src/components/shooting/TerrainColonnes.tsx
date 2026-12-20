"use client";

import { useEffect, useState } from "react";
import {
  ZONES,
  ZONE_COLORS_JOUEUR,
  ZONE_ORDER,
  formatAvg,
  roundedShares,
  type ZoneKey,
  type ZoneSummary,
} from "@/lib/shooting-zones";

/**
 * La carte de tirs du joueur : un demi-terrain FIBA en maquette (1 unité =
 * 10 cm, panier au fond), d'où sort une colonne par catégorie. Plus elle est
 * haute, plus la catégorie rapporte de points : la zone forte se lit sans
 * chiffre. Le terrain se couche et les colonnes poussent à l'ouverture.
 * Le staff garde la carte à plat (`ShootingCourt`).
 */

// ---- Terrain (les mêmes mesures que ShootingCourt) ----
const W = 150;
const H = 112;
const HOOP = { x: 75, y: 15.75 };
const PAINT = { x: 50.5, w: 49, h: 58 };
const R3 = 67.5;
const CORNER_X = 9;
const CORNER_Y = HOOP.y + Math.sqrt(R3 ** 2 - (HOOP.x - CORNER_X) ** 2);
const FT_R = 18;

// ---- Vue : le plan basculé de 48°, en perspective ----
const VUE = { l: 390, h: 270, echelle: 2.05, distance: 300, cx: 195, cy: 150 };
const BASCULE = (48 * Math.PI) / 180;
const DUREE_MS = 1100;
/** hauteur de la plus haute colonne, en décimètres */
const HAUT_MAX = 40;
const RAYON = 9;

type P3 = [number, number, number];

/** Où se dresse la colonne de chaque catégorie. */
const PLACE: Record<ZoneKey, { x: number; y: number }> = {
  paint: { x: 75, y: 34 },
  mid: { x: 25, y: 46 },
  ft: { x: 75, y: 64 },
  three: { x: 120, y: 96 },
};
/** du fond vers le spectateur : une colonne proche passe devant */
const DU_FOND: ZoneKey[] = [...ZONE_ORDER].sort((a, b) => PLACE[a].y - PLACE[b].y);

function arc(cx: number, cy: number, r: number, a0: number, a1: number, z = 0, n = 40): P3[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a), z] as P3;
  });
}

const ALPHA = Math.atan2(CORNER_Y - HOOP.y, HOOP.x - CORNER_X);
const DANS_ARC: P3[] = [
  [CORNER_X, 0, 0],
  ...arc(HOOP.x, HOOP.y, R3, Math.PI - ALPHA, ALPHA, 0, 60),
  [W - CORNER_X, 0, 0],
];
const RAQUETTE: P3[] = [
  [PAINT.x, 0, 0],
  [PAINT.x + PAINT.w, 0, 0],
  [PAINT.x + PAINT.w, PAINT.h, 0],
  [PAINT.x, PAINT.h, 0],
];
const SOL: P3[] = [
  [0, 0, 0],
  [W, 0, 0],
  [W, H, 0],
  [0, H, 0],
];

export function TerrainColonnes({
  zones,
  hotZone,
}: {
  zones: Record<ZoneKey, ZoneSummary>;
  hotZone: ZoneKey | null;
}) {
  // 0 : terrain à plat, colonnes rentrées ; 1 : la maquette debout
  const [e, setE] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setE(1);
      return;
    }
    let image = 0;
    const debut = performance.now();
    const avancer = (t: number) => {
      const p = Math.min(1, (t - debut) / DUREE_MS);
      setE(1 - (1 - p) ** 3);
      if (p < 1) image = requestAnimationFrame(avancer);
    };
    image = requestAnimationFrame(avancer);
    return () => cancelAnimationFrame(image);
  }, []);

  const angle = BASCULE * e;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const projeter = ([x, y, z]: P3): string => {
    const u = x - 75;
    const v = y - 60;
    const f = VUE.distance / (VUE.distance - (v * sin + z * cos));
    return `${(VUE.cx + u * f * VUE.echelle).toFixed(1)},${(VUE.cy + (v * cos - z * sin) * f * VUE.echelle).toFixed(1)}`;
  };
  const trace = (pts: P3[], ferme = false) => `M${pts.map(projeter).join("L")}${ferme ? "Z" : ""}`;
  const point = (p: P3) => projeter(p).split(",").map(Number) as [number, number];

  const couleurs = ZONE_COLORS_JOUEUR;
  const parts = roundedShares({
    paint: zones.paint.share,
    mid: zones.mid.share,
    three: zones.three.share,
    ft: zones.ft.share,
  });
  const partMax = Math.max(1, ...ZONE_ORDER.map((k) => parts[k]));
  const label = ZONE_ORDER.map(
    (k) => `${ZONES[k].label} : ${parts[k]} % des points, ${formatAvg(zones[k].pointsPerMatch)} points par match`
  ).join(". ");

  // le panier, un peu grossi pour se lire
  const cercle = { y: 17.5, z: 30.5, r: 3.6 };
  const planche = 12;

  return (
    <svg viewBox={`0 0 ${VUE.l} ${VUE.h}`} role="img" aria-label={label} className="block h-auto w-full">
      {/* l'ombre portée et la tranche : un objet posé sur la page */}
      <path
        d={trace([[6, H + 3, -8], [W - 6, H + 3, -8], [W - 10, H + 12, -8], [10, H + 12, -8]], true)}
        fill="#0a1230"
        opacity={0.1 * e}
      />
      <path d={trace([[0, H, 0], [W, H, 0], [W, H, -4], [0, H, -4]], true)} fill="#c9cedd" />

      {/* le sol : chaque zone teintée de sa couleur */}
      <path d={trace(SOL, true)} fill="#ffffff" />
      <path d={trace(SOL, true)} fill={couleurs.three} opacity={0.14} />
      <path d={trace(DANS_ARC, true)} fill="#ffffff" />
      <path d={trace(DANS_ARC, true)} fill={couleurs.mid} opacity={0.16} />
      <path d={trace(RAQUETTE, true)} fill="#ffffff" />
      <path d={trace(RAQUETTE, true)} fill={couleurs.paint} opacity={0.16} />

      <g fill="none" stroke="#0a1230" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" opacity={0.55}>
        <path d={trace(DANS_ARC)} />
        <path d={trace(RAQUETTE, true)} />
        <path d={trace(arc(75, PAINT.h, FT_R, 0, Math.PI))} />
        <path d={trace(arc(75, PAINT.h, FT_R, Math.PI, 2 * Math.PI))} strokeDasharray="4 4" opacity={0.65} />
        <path d={trace(arc(HOOP.x, HOOP.y, 12.5, 0, Math.PI))} />
        <path d={trace(SOL, true)} />
      </g>
      <path
        d={trace([[PAINT.x, PAINT.h, 0], [PAINT.x + PAINT.w, PAINT.h, 0]])}
        stroke={couleurs.ft}
        strokeWidth={3.5}
        strokeLinecap="round"
      />

      {/* le panier debout : poteau, planche, filet, cercle */}
      <path d={trace(arc(75, cercle.y, 6, 0, 2 * Math.PI), true)} fill="#0a1230" opacity={0.14} />
      <path
        d={trace([[75, 3, 0], [75, 3, 34], [75, planche, 34]])}
        fill="none"
        stroke="#0a1230"
        strokeWidth={4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={trace([[62, planche, 28], [88, planche, 28], [88, planche, 42], [62, planche, 42]], true)}
        fill="#ffffff"
        stroke="#0a1230"
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <path
        d={trace([[70.5, planche, 29.5], [79.5, planche, 29.5], [79.5, planche, 36], [70.5, planche, 36]], true)}
        fill="none"
        stroke="#e3202f"
        strokeWidth={1.3}
      />
      <g fill="none" stroke="#9aa1b8" strokeWidth={0.9}>
        {Array.from({ length: 8 }, (_, i) => {
          const a = (i / 8) * 2 * Math.PI;
          return (
            <path
              key={i}
              d={trace([
                [75 + cercle.r * Math.cos(a), cercle.y + cercle.r * Math.sin(a), cercle.z],
                [75 + 2 * Math.cos(a + 0.4), cercle.y + 2 * Math.sin(a + 0.4), cercle.z - 5.5],
              ])}
            />
          );
        })}
      </g>
      <path
        d={trace(arc(75, cercle.y, cercle.r, 0, 2 * Math.PI), true)}
        fill="none"
        stroke="#e3202f"
        strokeWidth={2.6}
      />

      {DU_FOND.map((k) => {
        const { x, y } = PLACE[k];
        const h = (parts[k] / partMax) * HAUT_MAX * e;
        const corps = [...arc(x, y, RAYON, 0, Math.PI, 0, 24), ...arc(x, y, RAYON, Math.PI, 0, h, 24)];
        const [sx, sy] = point([x, y, 0]);
        const [hx, hy] = point([x, y, h]);
        return (
          <g key={k}>
            <ellipse
              cx={sx}
              cy={sy + 2}
              rx={RAYON * VUE.echelle * 1.25}
              ry={RAYON * VUE.echelle * 0.62}
              fill="#0a1230"
              opacity={0.14 * e}
            />
            <path d={trace(corps, true)} fill={couleurs[k]} />
            {/* le flanc est dans l'ombre, le dessus dans la lumière */}
            <path d={trace(corps, true)} fill="#0a1230" opacity={0.25} />
            <path
              d={trace(arc(x, y, RAYON, 0, 2 * Math.PI, h), true)}
              fill={couleurs[k]}
              stroke="#ffffff"
              strokeOpacity={0.4}
              strokeWidth={1}
            />
            <text
              x={hx}
              y={hy - 16}
              textAnchor="middle"
              className="ed-value"
              fontSize={k === hotZone ? 30 : 23}
              fill="#0a1230"
              stroke="#f4f5f9"
              strokeWidth={4}
              paintOrder="stroke"
              opacity={e}
            >
              {Math.round(parts[k] * e)}%
            </text>
          </g>
        );
      })}
    </svg>
  );
}
