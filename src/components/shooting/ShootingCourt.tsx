import {
  ZONES,
  ZONE_COLORS,
  ZONE_ORDER,
  formatAvg,
  roundedShares,
  type ZoneKey,
  type ZoneSummary,
} from "@/lib/shooting-zones";

/**
 * Demi-terrain FIBA vu du panier (panier en haut), à l'échelle : 1 unité =
 * 10 cm. Trois zones + la ligne des lancers francs, chacune dans SA couleur
 * (`ZONE_COLORS`, la même que les barres du match par match). Chaque zone
 * porte son étiquette « part des points | points par match » ; l'étiquette
 * des LF est posée sur la ligne des lancers francs, et la zone chaude a son
 * étiquette cerclée de sa couleur.
 */

export type CourtVariant = "player" | "staff";

interface CourtPalette {
  frame: string;
  chipText: string;
  chipRule: string;
}

const PALETTES: Record<CourtVariant, CourtPalette> = {
  player: { frame: "#1c3a4b", chipText: "#1c3a4b", chipRule: "rgba(28,58,75,0.25)" },
  staff: { frame: "#7b4a2b", chipText: "#0f2a4a", chipRule: "rgba(123,74,43,0.3)" },
};

const LINES = "#fbf5e8";
const CHIP_BG = "#fbf5e8";

// ---- Géométrie (FIBA, en décimètres) ----
const W = 150; // largeur du terrain : 15 m
const H = 112; // on montre 11,2 m depuis la ligne de fond
const HOOP = { x: 75, y: 15.75 }; // centre du cercle : 1,575 m de la ligne de fond
const PAINT = { x: 50.5, w: 49, h: 58 }; // raquette 4,90 × 5,80 m
const THREE_R = 67.5; // ligne à 3 pts : 6,75 m
const CORNER_X = 9; // 0,90 m de la ligne de touche
const CORNER_Y = HOOP.y + Math.sqrt(THREE_R ** 2 - (HOOP.x - CORNER_X) ** 2);
const FT_R = 18; // cercle des lancers francs

const INSIDE_ARC = `M${CORNER_X},0 L${CORNER_X},${CORNER_Y} A${THREE_R},${THREE_R} 0 0 0 ${W - CORNER_X},${CORNER_Y} L${W - CORNER_X},0 Z`;
const THREE_LINE = `M${CORNER_X},0 L${CORNER_X},${CORNER_Y} A${THREE_R},${THREE_R} 0 0 0 ${W - CORNER_X},${CORNER_Y} L${W - CORNER_X},0`;

const LABEL_POS: Record<ZoneKey, { x: number; y: number }> = {
  paint: { x: 75, y: 35 },
  ft: { x: 75, y: PAINT.h }, // posée sur la ligne des lancers francs
  mid: { x: 75, y: 74 },
  three: { x: 75, y: 99 },
};

function ZoneChip({
  x,
  y,
  percent,
  points,
  palette,
  color,
  isHot,
  tag,
}: {
  x: number;
  y: number;
  percent: number;
  points: string;
  palette: CourtPalette;
  color: string;
  isHot: boolean;
  /** étiquette colorée à gauche (LF : sa catégorie n'a pas de surface) */
  tag?: string;
}) {
  const tagW = tag ? 10 : 0;
  const body = 36;
  const w = tagW + body;
  const h = 11;
  return (
    <g transform={`translate(${x - w / 2} ${y - h / 2})`}>
      <rect
        width={w}
        height={h}
        rx={2}
        fill={CHIP_BG}
        stroke={isHot ? color : palette.chipRule}
        strokeWidth={isHot ? 1 : 0.4}
      />
      {tag && (
        <>
          <path
            d={`M2,0 H${tagW} V${h} H2 A2,2 0 0 1 0,${h - 2} V2 A2,2 0 0 1 2,0 Z`}
            fill={color}
          />
          <text
            x={tagW / 2}
            y={h / 2}
            dominantBaseline="central"
            textAnchor="middle"
            fontSize={4.6}
            fontWeight={800}
            fill="#ffffff"
          >
            {tag}
          </text>
        </>
      )}
      <line
        x1={tagW + body / 2}
        y1={2.2}
        x2={tagW + body / 2}
        y2={h - 2.2}
        stroke={palette.chipRule}
        strokeWidth={0.5}
      />
      <text
        x={tagW + body / 4}
        y={h / 2}
        dominantBaseline="central"
        textAnchor="middle"
        fontSize={5.6}
        fontWeight={800}
        fill={palette.chipText}
        style={{ fontVariantNumeric: "tabular-nums" }}
      >
        {percent}%
      </text>
      <text
        x={tagW + (body * 3) / 4}
        y={h / 2}
        dominantBaseline="central"
        textAnchor="middle"
        fontSize={5.6}
        fontWeight={800}
        fill={palette.chipText}
        style={{ fontVariantNumeric: "tabular-nums" }}
      >
        {points}
      </text>
    </g>
  );
}

export function ShootingCourt({
  zones,
  hotZone,
  variant = "player",
}: {
  zones: Record<ZoneKey, ZoneSummary>;
  hotZone: ZoneKey | null;
  variant?: CourtVariant;
}) {
  const palette = PALETTES[variant];
  const percents = roundedShares({
    paint: zones.paint.share,
    mid: zones.mid.share,
    three: zones.three.share,
    ft: zones.ft.share,
  });
  const label = ZONE_ORDER.map(
    (k) =>
      `${ZONES[k].label} : ${percents[k]} % des points, ${formatAvg(zones[k].pointsPerMatch)} points par match`
  ).join(". ");

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="block h-auto w-full">
      {/* 3 pts : tout le terrain, puis on recouvre l'intérieur de l'arc et la raquette */}
      <rect x={0} y={0} width={W} height={H} fill={ZONE_COLORS.three} />
      <path d={INSIDE_ARC} fill={ZONE_COLORS.mid} />
      <rect x={PAINT.x} y={0} width={PAINT.w} height={PAINT.h} fill={ZONE_COLORS.paint} />

      {/* Lignes du terrain */}
      <g fill="none" stroke={LINES} strokeWidth={0.9} strokeLinecap="round">
        <path d={THREE_LINE} />
        <rect x={PAINT.x} y={0} width={PAINT.w} height={PAINT.h} />
        <path d={`M${HOOP.x - FT_R},${PAINT.h} A${FT_R},${FT_R} 0 0 0 ${HOOP.x + FT_R},${PAINT.h}`} />
        <path
          d={`M${HOOP.x - FT_R},${PAINT.h} A${FT_R},${FT_R} 0 0 1 ${HOOP.x + FT_R},${PAINT.h}`}
          strokeDasharray="2.4 2"
          opacity={0.7}
        />
        {/* zone de non-charge (1,25 m) */}
        <path d={`M${HOOP.x - 12.5},${HOOP.y} A12.5,12.5 0 0 0 ${HOOP.x + 12.5},${HOOP.y}`} />
        {/* planche et cercle */}
        <line x1={HOOP.x - 9} y1={12} x2={HOOP.x + 9} y2={12} strokeWidth={1.4} />
        <circle cx={HOOP.x} cy={HOOP.y} r={2.25} />
      </g>
      {/* ligne des lancers francs, dans la couleur des LF */}
      <line
        x1={PAINT.x}
        y1={PAINT.h}
        x2={PAINT.x + PAINT.w}
        y2={PAINT.h}
        stroke={ZONE_COLORS.ft}
        strokeWidth={2.2}
      />
      <rect
        x={0.4}
        y={0.4}
        width={W - 0.8}
        height={H - 0.8}
        fill="none"
        stroke={palette.frame}
        strokeWidth={0.8}
      />

      {ZONE_ORDER.map((k) => (
        <ZoneChip
          key={k}
          x={LABEL_POS[k].x}
          y={LABEL_POS[k].y}
          percent={percents[k]}
          points={formatAvg(zones[k].pointsPerMatch)}
          palette={palette}
          color={ZONE_COLORS[k]}
          isHot={hotZone === k}
          tag={k === "ft" ? "LF" : undefined}
        />
      ))}
    </svg>
  );
}
