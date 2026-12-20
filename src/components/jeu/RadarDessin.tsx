"use client";

import { useEffect, useId, useState } from "react";
import { Illu } from "./Illu";

export interface PointRadar {
  key: string;
  label: string;
  illu: string;
  couleur: string;
  encre: string;
  niveau: number;
  /** avance vers le niveau suivant, 0 à 1 */
  avance: number;
  etiquette?: string;
}

const TAILLE = 360;
const CENTRE = TAILLE / 2;
const RAYON = 104;
/** sous le niveau 4, la toile garde de la place pour grandir */
const ECHELLE_MIN = 4;

const angle = (i: number, n: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
const pt = (i: number, n: number, r: number) => ({
  x: CENTRE + Math.cos(angle(i, n)) * r,
  y: CENTRE + Math.sin(angle(i, n)) * r,
});
const trace = (pts: { x: number; y: number }[]) =>
  pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
const milieu = (a: { x: number; y: number }, b: { x: number; y: number }) => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
});

/**
 * Le radar dessiné : chaque domaine colore son quartier, les illustrations
 * sont posées aux sommets avec leur NIVEAU et se touchent du doigt. La toile
 * grandit avec le joueur : son bord est le prochain niveau de son meilleur
 * domaine. Sert pour les six axes et pour les sous-domaines (trois à cinq).
 */
export function RadarDessin({
  points,
  onChoisir,
  titre,
  largeur = "400px",
}: {
  points: PointRadar[];
  onChoisir?: (key: string) => void;
  titre: string;
  /** largeur maximale (CSS) */
  largeur?: string;
}) {
  const n = points.length;
  const id = useId().replace(/:/g, "");
  const [deploye, setDeploye] = useState(false);
  useEffect(() => {
    const t = requestAnimationFrame(() => requestAnimationFrame(() => setDeploye(true)));
    return () => cancelAnimationFrame(t);
  }, []);

  const echelle = Math.max(ECHELLE_MIN, ...points.map((p) => p.niveau + 1));
  const sommets = points.map((p, i) => pt(i, n, (RAYON * (p.niveau + p.avance)) / echelle));

  return (
    <div className="relative mx-auto aspect-square w-full" style={{ maxWidth: largeur }}>
      <svg
        viewBox={`0 0 ${TAILLE} ${TAILLE}`}
        className="absolute inset-0 h-full w-full"
        role="img"
        aria-label={`${titre} : ${points.map((p) => `${p.label} niveau ${p.niveau}`).join(", ")}`}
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
        // en haut et en bas, l'étiquette est posée sur sa hauteur : un peu plus loin
        const ecart = Math.abs(Math.sin(angle(i, n))) > 0.99 ? (p.etiquette ? 18 : 8) : 0;
        const s = pt(i, n, RAYON + 42 + ecart);
        const contenu = (
          <>
            <Illu nom={p.illu} taille={46} />
            <span className="ed-value -mt-0.5 block text-[19px]" style={{ color: p.encre }}>
              Niv. {p.niveau}
            </span>
            <span aria-hidden className="mt-[3px] block h-[5px] w-12 overflow-hidden rounded-full bg-bord">
              <i
                className="block h-full rounded-full"
                style={{ width: `${p.avance * 100}%`, background: p.couleur }}
              />
            </span>
            <span className="mt-[3px] block whitespace-nowrap text-[13px] font-bold leading-tight text-ink">
              {p.label}
            </span>
            {p.etiquette && (
              <span className="mt-0.5 whitespace-nowrap rounded-full bg-or-pale px-2 text-[12px] font-bold leading-[17px] text-or-encre">
                {p.etiquette}
              </span>
            )}
          </>
        );
        const style = { left: `${(s.x / TAILLE) * 100}%`, top: `${(s.y / TAILLE) * 100}%` };
        const classe =
          "absolute flex w-[88px] -translate-x-1/2 -translate-y-1/2 flex-col items-center text-center";
        return onChoisir ? (
          <button
            key={p.key}
            type="button"
            onClick={() => onChoisir(p.key)}
            aria-label={`${p.label} : niveau ${p.niveau}. Voir le détail`}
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
