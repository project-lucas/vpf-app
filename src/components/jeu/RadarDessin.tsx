"use client";

import { useEffect, useId, useState } from "react";
import { Illu } from "./Illu";

export interface PointRadar {
  key: string;
  label: string;
  illu: string;
  couleur: string;
  encre: string;
  score: number;
  /** même mesure il y a sept jours : le contour pointillé */
  avant?: number;
  etiquette?: string;
}

const TAILLE = 360;
const CENTRE = TAILLE / 2;
const RAYON = 104;
/** un axe à zéro garde un début de pointe : la forme reste lisible */
const MIN = 0.07;

const angle = (i: number, n: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
const pt = (i: number, n: number, r: number) => ({
  x: CENTRE + Math.cos(angle(i, n)) * r,
  y: CENTRE + Math.sin(angle(i, n)) * r,
});
const trace = (pts: { x: number; y: number }[]) =>
  pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
const rayonDe = (score: number) => RAYON * Math.max(MIN, score / 99);
const milieu = (a: { x: number; y: number }, b: { x: number; y: number }) => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
});

/**
 * Le radar dessiné : chaque domaine colore son quartier, les illustrations
 * sont posées aux sommets et se touchent du doigt. Sert pour les six axes et
 * pour les sous-domaines (de trois à cinq pointes).
 */
export function RadarDessin({
  points,
  onChoisir,
  titre,
}: {
  points: PointRadar[];
  onChoisir?: (key: string) => void;
  titre: string;
}) {
  const n = points.length;
  const id = useId().replace(/:/g, "");
  const [deploye, setDeploye] = useState(false);
  useEffect(() => {
    const t = requestAnimationFrame(() => requestAnimationFrame(() => setDeploye(true)));
    return () => cancelAnimationFrame(t);
  }, []);

  const sommets = points.map((p, i) => pt(i, n, rayonDe(p.score)));
  const bouge = points.some((p) => p.avant !== undefined && p.avant !== p.score);

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[400px]">
      <svg
        viewBox={`0 0 ${TAILLE} ${TAILLE}`}
        className="absolute inset-0 h-full w-full"
        role="img"
        aria-label={`${titre} : ${points.map((p) => `${p.label} ${p.score}`).join(", ")}`}
      >
        <defs>
          <radialGradient id={`f${id}`} cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#fff" />
            <stop offset="1" stopColor="#eef1f8" />
          </radialGradient>
        </defs>
        {[1, 0.75, 0.5, 0.25].map((k, i) => (
          <polygon
            key={k}
            points={trace(points.map((_, j) => pt(j, n, RAYON * k)))}
            fill={i === 0 ? `url(#f${id})` : "none"}
            stroke="#0a1230"
            strokeOpacity={i === 0 ? 0.28 : 0.1}
            strokeWidth={i === 0 ? 2 : 1.2}
            strokeLinejoin="round"
          />
        ))}
        {points.map((p, i) => {
          const b = pt(i, n, RAYON);
          return (
            <line
              key={p.key}
              x1={CENTRE}
              y1={CENTRE}
              x2={b.x}
              y2={b.y}
              stroke="#0a1230"
              strokeOpacity="0.1"
              strokeWidth="1.2"
            />
          );
        })}

        <g
          className="motion-reduce:!transition-none"
          style={{
            transformOrigin: "50% 50%",
            transform: deploye ? "scale(1)" : "scale(0.05)",
            transition: "transform .8s cubic-bezier(.2,1.25,.4,1)",
          }}
        >
          {points.map((p, i) => (
            <polygon
              key={p.key}
              points={trace([
                { x: CENTRE, y: CENTRE },
                milieu(sommets[(i - 1 + n) % n], sommets[i]),
                sommets[i],
                milieu(sommets[i], sommets[(i + 1) % n]),
              ])}
              fill={p.couleur}
              fillOpacity={0.4}
            />
          ))}
          <polygon
            points={trace(sommets)}
            fill="none"
            stroke="#0a1230"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          {bouge && (
            <polygon
              points={trace(points.map((p, i) => pt(i, n, rayonDe(p.avant ?? p.score))))}
              fill="none"
              stroke="#59617f"
              strokeWidth="1.6"
              strokeDasharray="4 4"
              strokeLinejoin="round"
            />
          )}
          {sommets.map((s, i) => (
            <circle
              key={points[i].key}
              cx={s.x}
              cy={s.y}
              r="6.5"
              fill={points[i].couleur}
              stroke="#fff"
              strokeWidth="2.5"
            />
          ))}
        </g>
      </svg>

      {points.map((p, i) => {
        const s = pt(i, n, RAYON + 42);
        const contenu = (
          <>
            <Illu nom={p.illu} taille={46} />
            <span className="ed-value -mt-0.5 block text-[21px]" style={{ color: p.encre }}>
              {p.score}
            </span>
            <span className="block whitespace-nowrap text-[12px] font-bold leading-tight text-ink">
              {p.label}
            </span>
            {p.etiquette && (
              <span className="mt-0.5 whitespace-nowrap rounded-full bg-or-pale px-1.5 text-[11px] font-bold text-or-encre">
                {p.etiquette}
              </span>
            )}
          </>
        );
        const style = { left: `${(s.x / TAILLE) * 100}%`, top: `${(s.y / TAILLE) * 100}%` };
        const classe =
          "absolute flex w-[84px] -translate-x-1/2 -translate-y-1/2 flex-col items-center text-center";
        return onChoisir ? (
          <button
            key={p.key}
            type="button"
            onClick={() => onChoisir(p.key)}
            aria-label={`${p.label} : ${p.score} sur 99. Voir le détail`}
            className={`${classe} transition-transform active:scale-95`}
            style={style}
          >
            {contenu}
          </button>
        ) : (
          <div key={p.key} className={classe} style={style}>
            {contenu}
          </div>
        );
      })}
    </div>
  );
}
