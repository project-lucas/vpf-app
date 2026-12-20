"use client";

import { useId } from "react";

export interface PointMatch {
  id: string;
  date: string;
  points: number;
}

const L = 340;
const H = 168;
const MARGE = { haut: 26, bas: 22, gauche: 8, droite: 8 };

/**
 * Les points match après match. Un toucher choisit le match (son détail
 * s'affiche dessous) ; la moyenne est en pointillé, le record en or.
 */
export function CourbePoints({
  matchs,
  moyenne,
  choisi,
  onChoisir,
}: {
  /** chronologique, du plus ancien au plus récent */
  matchs: PointMatch[];
  moyenne: number;
  choisi: string;
  onChoisir: (id: string) => void;
}) {
  const degrade = useId();
  const haut = Math.max(10, ...matchs.map((m) => m.points)) * 1.08;
  const x = (i: number) =>
    matchs.length === 1
      ? L / 2
      : MARGE.gauche + 8 + (i * (L - MARGE.gauche - MARGE.droite - 16)) / (matchs.length - 1);
  const y = (v: number) => H - MARGE.bas - (v / haut) * (H - MARGE.haut - MARGE.bas);
  const ligne = matchs.map((m, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(m.points).toFixed(1)}`).join("");
  const record = Math.max(...matchs.map((m) => m.points));
  const iRecord = matchs.findIndex((m) => m.points === record);
  const iChoisi = matchs.findIndex((m) => m.id === choisi);
  const jour = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
  const largeur = (L - MARGE.gauche - MARGE.droite) / matchs.length;

  return (
    <svg
      viewBox={`0 0 ${L} ${H}`}
      className="block w-full touch-manipulation"
      role="img"
      aria-label={`Points par match, du ${jour(matchs[0].date)} au ${jour(matchs[matchs.length - 1].date)} : ${matchs
        .map((m) => m.points)
        .join(", ")}. Moyenne ${moyenne.toFixed(1).replace(".", ",")}.`}
    >
      <defs>
        <linearGradient id={degrade} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0a1230" stopOpacity=".16" />
          <stop offset="1" stopColor="#0a1230" stopOpacity="0" />
        </linearGradient>
      </defs>
      <line x1={MARGE.gauche} x2={L - MARGE.droite} y1={y(0)} y2={y(0)} stroke="#dde1ec" strokeWidth="1.5" />
      <line
        x1={MARGE.gauche}
        x2={L - MARGE.droite}
        y1={y(moyenne)}
        y2={y(moyenne)}
        stroke="#737b9a"
        strokeWidth="1.2"
        strokeDasharray="4 4"
      />
      {matchs.length > 1 && (
        <>
          <path
            d={`${ligne}L${x(matchs.length - 1)},${y(0)}L${x(0)},${y(0)}Z`}
            fill={`url(#${degrade})`}
          />
          <path d={ligne} fill="none" stroke="#0a1230" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
        </>
      )}
      {matchs.map((m, i) => {
        const or = i === iRecord;
        const sel = i === iChoisi;
        return (
          <g key={m.id} onClick={() => onChoisir(m.id)} className="cursor-pointer">
            <rect x={MARGE.gauche + i * largeur} y={0} width={largeur} height={H} fill="transparent" />
            {(sel || or || matchs.length <= 10) && (
              <circle
                cx={x(i)}
                cy={y(m.points)}
                r={sel ? 7 : 4.5}
                fill={or ? "#d9a441" : sel ? "#e3202f" : "#0a1230"}
                stroke="#f4f5f9"
                strokeWidth="2.5"
              />
            )}
            {(sel || or) && (
              <text
                x={Math.min(L - 16, Math.max(16, x(i)))}
                y={y(m.points) - 12}
                textAnchor="middle"
                className="ed-value"
                fontSize="18"
                fill={or ? "#8a5f12" : "#0a1230"}
              >
                {m.points}
              </text>
            )}
          </g>
        );
      })}
      <text x={MARGE.gauche} y={H - 4} fontSize="12" fill="#59617f">
        {jour(matchs[0].date)}
      </text>
      {matchs.length > 1 && (
        <text x={L - MARGE.droite} y={H - 4} fontSize="12" textAnchor="end" fill="#59617f">
          {jour(matchs[matchs.length - 1].date)}
        </text>
      )}
    </svg>
  );
}
