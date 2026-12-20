import { formatDateFr } from "@/lib/dates";
import {
  ZONES,
  ZONE_COLORS,
  ZONE_COLORS_JOUEUR,
  ZONE_ORDER,
  formatAvg,
  type ShootingSummary,
} from "@/lib/shooting-zones";
import { ShootingCourt, type CourtVariant } from "./ShootingCourt";
import { TerrainColonnes } from "./TerrainColonnes";

/**
 * Récap de toutes les feuilles de match : la carte de tirs (part des paniers
 * et points par match, zone par zone), les moyennes par match, puis le
 * match par match empilé par zone. Même composant côté joueur (thème
 * éditorial) et côté staff (fiche › Stats) — seul l'habillage change. Le
 * joueur les lit en deux temps (`partie`) : la carte dans l'onglet Tirs, les
 * chiffres dans une fenêtre.
 */

interface Skin {
  overline: string;
  title: string;
  meta: string;
  statBox: string;
  statValue: string;
  statLabel: string;
  rule: string;
  divide: string;
  levelBadge: string;
  track: string;
  fill: string;
  you: { possessive: string; subject: string };
}

const SKINS: Record<CourtVariant, Skin> = {
  player: {
    overline: "ed-display text-[22px]",
    title: "ed-value text-[20px] text-ink",
    meta: "text-[13px] text-meta",
    statBox: "rounded-2xl bg-card px-1 py-3 text-center",
    statValue: "ed-value text-[26px] leading-none text-ink",
    statLabel: "mt-1.5 text-[13px] leading-tight text-meta",
    rule: "border-hair",
    divide: "divide-hair",
    levelBadge:
      "ed-value inline-flex w-10 shrink-0 justify-center rounded-lg bg-ink py-1.5 text-[17px] text-white",
    track: "bg-tan",
    fill: "bg-ink",
    you: { possessive: "tes", subject: "Ta" },
  },
  staff: {
    overline: "text-[10px] font-bold uppercase tracking-[0.14em] text-navy-400",
    title: "text-base font-extrabold text-navy-900",
    meta: "text-xs text-navy-400",
    statBox: "rounded-xl bg-navy-50 px-1 py-2 text-center",
    statValue: "text-lg font-extrabold leading-none text-navy-800",
    statLabel: "mt-1 text-[9px] font-semibold uppercase leading-tight tracking-wide text-navy-400",
    rule: "border-navy-100",
    divide: "divide-navy-100",
    levelBadge:
      "inline-flex w-10 shrink-0 justify-center rounded-lg bg-navy-800 py-1 text-sm font-extrabold text-white",
    track: "bg-navy-50",
    fill: "bg-navy-700",
    you: { possessive: "ses", subject: "Sa" },
  },
};

const BAR_MAX_PX = 88;

function shortDate(iso: string): string {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
}

export function ShootingRecap({
  summary,
  variant = "player",
  partie,
}: {
  summary: ShootingSummary;
  variant?: CourtVariant;
  /** absent : tout, l'un sous l'autre (staff) */
  partie?: "carte" | "chiffres";
}) {
  const skin = SKINS[variant];
  const couleurs = variant === "player" ? ZONE_COLORS_JOUEUR : ZONE_COLORS;
  const { zones, hotZone } = summary;
  const span =
    summary.matches === 1
      ? `le ${formatDateFr(summary.firstDate)}`
      : `du ${shortDate(summary.firstDate)} au ${shortDate(summary.lastDate)}`;

  const stats = [
    { label: "Points", value: formatAvg(summary.pointsPerMatch) },
    { label: "Minutes", value: formatAvg(summary.minutesPerMatch) },
    { label: "Fautes", value: formatAvg(summary.foulsPerMatch) },
  ];

  const maxPoints = Math.max(1, ...summary.perMatch.map((m) => m.points));
  const maxLevelPoints = Math.max(1, ...summary.byLevel.map((l) => l.pointsPerMatch));

  const carte = (
    <>
      {/* ---- Carte de tirs ---- */}
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className={skin.overline}>Carte de tirs</p>
          <p className={`mt-1 ${skin.title}`}>
            {summary.matches} match{summary.matches > 1 ? "s" : ""}
          </p>
          <p className={`mt-0.5 ${skin.meta}`}>{span}</p>
        </div>
        {hotZone && (
          <p className={`shrink-0 text-right ${skin.meta}`}>
            {skin.you.subject} zone chaude
            <br />
            <span className={skin.title}>{ZONES[hotZone].short}</span>
          </p>
        )}
      </div>

      {variant === "player" ? (
        <>
          {/* la maquette : une colonne par catégorie, les points par match dessous */}
          <div className="mt-1">
            <TerrainColonnes zones={zones} hotZone={hotZone} />
          </div>
          <dl className="grid grid-cols-4 gap-1 text-center">
            {ZONE_ORDER.map((k) => (
              <div key={k}>
                <dd className="ed-value text-[22px] leading-none text-ink">{formatAvg(zones[k].pointsPerMatch)}</dd>
                <dt className="mt-1 flex items-center justify-center gap-1.5 text-[13px] leading-tight text-meta">
                  <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: couleurs[k] }} aria-hidden />
                  {ZONES[k].short}
                </dt>
              </div>
            ))}
          </dl>
          <p className={`mt-2 text-center ${skin.meta}`}>
            <strong>%</strong> = part de tes points · <strong>chiffre</strong> = points par match
          </p>
        </>
      ) : (
        <>
          <div className="mt-3 overflow-hidden rounded-[18px]">
            <ShootingCourt zones={zones} hotZone={hotZone} variant={variant} />
          </div>
          <p className={`mt-2 ${skin.meta}`}>
            <strong>%</strong> = part de {skin.you.possessive} points ·{" "}
            <strong>chiffre</strong> = points par match
          </p>
        </>
      )}

    </>
  );
  const chiffres = (
    <>
      {/* ---- Moyennes par match ---- */}
      <p className={`${partie ? "" : "mt-6"} ${skin.overline}`}>Moyenne par match</p>
      <div className="mt-2 grid grid-cols-3 gap-1.5">
        {stats.map((s) => (
          <div key={s.label} className={skin.statBox}>
            <p className={skin.statValue}>{s.value}</p>
            <p className={skin.statLabel}>{s.label}</p>
          </div>
        ))}
      </div>

      {/* paniers marqués par catégorie, et ce qu'ils rapportent */}
      <div className="mt-1.5 grid grid-cols-4 gap-1.5">
        {ZONE_ORDER.map((k) => (
          <div key={k} className={`relative overflow-hidden ${skin.statBox}`}>
            <span
              className="absolute inset-x-0 top-0 h-1"
              style={{ background: couleurs[k] }}
              aria-hidden
            />
            <p className={skin.statValue}>{formatAvg(zones[k].madePerMatch)}</p>
            <p className={skin.statLabel}>
              {k === "ft" ? "LF réussis" : `Paniers ${ZONES[k].short.toLowerCase()}`}
            </p>
            <p className={`mt-1 font-bold tabular-nums ${skin.meta}`}>
              = {formatAvg(zones[k].pointsPerMatch)} pts
            </p>
          </div>
        ))}
      </div>

      {/* ---- Par niveau adverse : 20 pts contre une D1, ce n'est pas 20 pts contre une R1 ---- */}
      {summary.byLevel.length > 0 && (
        <>
          <p className={`mt-6 ${skin.overline}`}>Par niveau adverse</p>
          <div className={`mt-2 divide-y ${skin.divide}`}>
            {summary.byLevel.map((l) => (
              <div key={l.level} className="flex items-center gap-3 py-2">
                <span className={skin.levelBadge}>{l.level}</span>
                <div className="min-w-0 flex-1">
                  <div className={`h-2 overflow-hidden rounded-full ${skin.track}`}>
                    <div
                      className={`h-full rounded-full ${skin.fill}`}
                      style={{ width: `${(l.pointsPerMatch / maxLevelPoints) * 100}%` }}
                    />
                  </div>
                  <p className={`mt-1 ${skin.meta}`}>
                    {l.matches} match{l.matches > 1 ? "s" : ""} · {formatAvg(l.minutesPerMatch)} min
                  </p>
                </div>
                <p className={`shrink-0 text-right ${skin.title}`}>
                  {formatAvg(l.pointsPerMatch)}
                  <span className={`ml-1 ${skin.meta}`}>pts/match</span>
                </p>
              </div>
            ))}
          </div>
        </>
      )}

      {/* ---- Match par match ---- */}
      <p className={`mt-6 ${skin.overline}`}>Match par match · points</p>
      {/* row-reverse : le défilement démarre sur le match le plus récent, à droite */}
      <div className={`mt-2 flex flex-row-reverse overflow-x-auto border-b pb-1 ${skin.rule}`}>
        <div className="flex min-w-full items-end gap-1.5 px-0.5">
          {summary.perMatch.map((m) => {
            // flex-col-reverse : le premier segment est en bas (la raquette, au pied de la barre)
            const segments = ZONE_ORDER.map((k) => ({
              key: k,
              value: m.byZone[k],
              color: couleurs[k],
            }));
            return (
              <div
                key={m.id}
                className="flex min-w-8 max-w-14 flex-1 shrink-0 flex-col items-center"
                title={`${formatDateFr(m.date)}${m.opponentLevel ? ` contre une ${m.opponentLevel}` : ""} : ${m.points} pts — raquette ${m.byZone.paint}, 2 pts ext. ${m.byZone.mid}, 3 pts ${m.byZone.three}, LF ${m.byZone.ft}`}
              >
                <span className={`mb-1 font-bold tabular-nums ${skin.meta}`}>{m.points}</span>
                <div
                  className="flex w-5 flex-col-reverse overflow-hidden rounded-t-[3px] bg-current/10"
                  style={{ height: Math.max(2, (m.points / maxPoints) * BAR_MAX_PX) }}
                >
                  {segments.map((s) =>
                    s.value > 0 ? (
                      <div key={s.key} style={{ flexGrow: s.value, background: s.color }} />
                    ) : null
                  )}
                </div>
                <span className={`mt-1 text-[12px] tabular-nums ${skin.meta}`}>
                  {shortDate(m.date)}
                </span>
                <span className={`text-[12px] font-bold ${skin.meta}`}>
                  {m.opponentLevel ?? "—"}
                </span>
              </div>
            );
          })}
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
        {ZONE_ORDER.map((k) => (
          <span key={k} className={`inline-flex items-center gap-1.5 ${skin.meta}`}>
            <span className="size-2.5 rounded-[2px]" style={{ background: couleurs[k] }} aria-hidden />
            {ZONES[k].short}
          </span>
        ))}
      </div>
    </>
  );
  return (
    <div>
      {partie !== "chiffres" && carte}
      {partie !== "carte" && chiffres}
    </div>
  );
}
