"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Check, Phone, PhoneCall, Plus } from "lucide-react";
import { ReviewReplyBox } from "@/components/coach/ReviewReplyBox";
import { REVIEW_HEALTH_LABELS } from "@/lib/constants";
import { setKickoffDone, setPlayerUpsells } from "@/app/actions/home";
import { PLAYER_UPSELLS, UPSELL_INFO, canHaveUpsells, type PlayerUpsell } from "@/lib/offers";
import { proposeKickoff } from "@/app/actions/kickoff";
import { formatDateFr } from "@/lib/dates";
import { formatSlotShortFr } from "@/lib/kickoff-slots";
import type { HomeRow, MatchPoint, Trend, WeekCell } from "@/lib/staff-overview";

type ReviewDetail = NonNullable<HomeRow["reviewDetail"]>;
import type { PlayerOffer } from "@/lib/types";

/** P en noir (perf), F en bleu (formation). */
export function OfferMark({ offer }: { offer: PlayerOffer }) {
  const perf = offer === "perf";
  return (
    <span
      title={perf ? "Perf" : "Formation"}
      className={`inline-flex h-6 w-6 items-center justify-center rounded-md text-[11px] font-extrabold text-white ${
        perf ? "bg-[#111111]" : "bg-[#2563eb]"
      }`}
    >
      {perf ? "P" : "F"}
    </span>
  );
}

/**
 * L'offre et ses options (0054) : la lettre de l'offre, puis un diminutif
 * coloré par option prise (AGY orange, N vert, M violet). Pour un joueur
 * Perf, un clic ouvre les trois options : on coche, c'est enregistré.
 */
export function OfferCell({
  playerId,
  offer,
  upsells,
  canEdit = true,
}: {
  playerId: string;
  offer: PlayerOffer;
  upsells: PlayerUpsell[];
  canEdit?: boolean;
}) {
  const [list, setList] = useState<PlayerUpsell[]>(upsells);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const marks = PLAYER_UPSELLS.filter((u) => list.includes(u)).map((u) => (
    <span
      key={u}
      title={UPSELL_INFO[u].label}
      style={{ backgroundColor: UPSELL_INFO[u].color }}
      className="inline-flex h-6 min-w-6 items-center justify-center rounded-md px-1.5 text-[10.5px] font-extrabold tracking-wide text-white"
    >
      {UPSELL_INFO[u].short}
    </span>
  ));

  if (!canHaveUpsells(offer) || !canEdit) {
    return (
      <span className="inline-flex items-center gap-1">
        <OfferMark offer={offer} />
        {canHaveUpsells(offer) && marks}
      </span>
    );
  }

  const toggle = (u: PlayerUpsell) => {
    const before = list;
    const next = PLAYER_UPSELLS.filter((x) => (x === u ? !before.includes(u) : before.includes(x)));
    setList(next);
    setError(null);
    startTransition(async () => {
      const r = await setPlayerUpsells(playerId, next);
      if (!r.ok) {
        setList(before);
        setError(r.error);
      }
    });
  };

  return (
    <span ref={ref} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        title="Options de l'offre Perf : cliquer pour cocher"
        className="inline-flex items-center gap-1 rounded-lg p-0.5 hover:bg-navy-100/70"
      >
        <OfferMark offer={offer} />
        {marks}
        {list.length === 0 && (
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-md border border-dashed border-navy-200 text-navy-300">
            <Plus size={11} />
          </span>
        )}
      </button>
      {open && (
        <span className="absolute left-0 top-full z-30 mt-1 block w-56 whitespace-normal rounded-xl border border-navy-100 bg-white p-2 text-left shadow-lg">
          <span className="mb-1 block px-1 text-[10px] font-bold uppercase tracking-[0.1em] text-navy-400">
            Options Perf
          </span>
          {PLAYER_UPSELLS.map((u) => {
            const on = list.includes(u);
            return (
              <button
                key={u}
                type="button"
                role="switch"
                aria-checked={on}
                onClick={() => toggle(u)}
                className="flex w-full items-center gap-2 rounded-lg px-1.5 py-1.5 text-left hover:bg-navy-50"
              >
                <span
                  style={on ? { backgroundColor: UPSELL_INFO[u].color, borderColor: UPSELL_INFO[u].color } : undefined}
                  className={`inline-flex h-6 min-w-8 items-center justify-center rounded-md border px-1.5 text-[10.5px] font-extrabold tracking-wide ${
                    on ? "text-white" : "border-navy-200 text-navy-400"
                  }`}
                >
                  {UPSELL_INFO[u].short}
                </span>
                <span className="min-w-0 flex-1 text-[12.5px] font-semibold text-navy-800">{UPSELL_INFO[u].label}</span>
                {on && <Check size={14} className="text-success" />}
              </button>
            );
          })}
          {error && <span className="mt-1 block px-1 text-[11.5px] font-semibold text-danger">{error}</span>}
        </span>
      )}
    </span>
  );
}

const TREND_LOOK: Record<Trend, { color: string; label: string }> = {
  up: { color: "text-success", label: "en hausse" },
  down: { color: "text-danger", label: "en baisse" },
  stable: { color: "text-navy-400", label: "stable" },
};

export function TrendArrow({ trend, size = 14 }: { trend: Trend | null; size?: number }) {
  if (!trend) return null;
  const Icon = trend === "up" ? ArrowUpRight : trend === "down" ? ArrowDownRight : ArrowRight;
  return (
    <span title={TREND_LOOK[trend].label} className={TREND_LOOK[trend].color}>
      <Icon size={size} aria-label={TREND_LOOK[trend].label} />
    </span>
  );
}

/** Courbe des taux hebdomadaires (les plus anciens à gauche). */
export function Sparkline({ history, trend }: { history: WeekCell[]; trend: Trend | null }) {
  const pts = [...history]
    .slice(0, 6)
    .reverse()
    .map((c) => (c.planned > 0 ? Math.min(1, c.done / c.planned) : null));
  const known = pts.filter((p): p is number => p !== null);
  if (known.length < 2) return <span className="text-xs text-navy-300">—</span>;
  const w = 56;
  const h = 18;
  const step = w / (pts.length - 1);
  const coords = pts
    .map((p, i) => (p === null ? null : `${(i * step).toFixed(1)},${(h - 2 - p * (h - 4)).toFixed(1)}`))
    .filter(Boolean)
    .join(" ");
  const stroke = trend === "up" ? "#15803d" : trend === "down" ? "#b91c1c" : "#6487ab";
  return (
    <span className="inline-flex items-center gap-1">
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
        <polyline points={coords} fill="none" stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
      <TrendArrow trend={trend} />
    </span>
  );
}

/** Le scoring du dernier match, et l'historique dans une petite bulle au clic. */
export function ScoreCell({ matches, trend }: { matches: MatchPoint[]; trend: Trend | null }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (matches.length === 0) return <span className="text-xs text-navy-300">—</span>;
  const color =
    trend === "up" ? "text-success" : trend === "down" ? "text-danger" : "text-navy-900";
  return (
    <span ref={ref} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[13px] font-extrabold tabular-nums hover:bg-navy-50 ${color}`}
      >
        {matches[0].points} pts
        <TrendArrow trend={trend} size={13} />
      </button>
      {open && (
        <span className="absolute left-0 top-full z-30 mt-1 block w-48 rounded-xl border border-navy-100 bg-white p-2.5 text-left shadow-lg">
          <span className="mb-1 block text-[10px] font-bold uppercase tracking-[0.1em] text-navy-400">
            Derniers matchs
          </span>
          {matches.map((m) => (
            <span key={`${m.date}-${m.points}`} className="flex justify-between py-0.5 text-[12px] text-navy-700">
              <span>{formatDateFr(m.date)}</span>
              <span className="tabular-nums">
                <b className="text-navy-900">{m.points} pts</b> · {m.minutes} min
              </span>
            </span>
          ))}
        </span>
      )}
    </span>
  );
}

/** Deux appels WhatsApp : le joueur, puis un parent. */
export function CallLinks({
  name,
  playerUrl,
  parent,
}: {
  name: string;
  playerUrl: string | null;
  parent: { url: string; name: string } | null;
}) {
  const base = "flex h-8 w-8 items-center justify-center rounded-full border transition-colors";
  const on = "border-[#25D366]/40 text-[#128C7E] hover:bg-[#25D366]/10";
  const off = "border-navy-100 text-navy-200 cursor-not-allowed";
  return (
    <span className="inline-flex items-center gap-1.5">
      {playerUrl ? (
        <a href={playerUrl} target="_blank" rel="noopener noreferrer" className={`${base} ${on}`} title={`Appeler ${name} sur WhatsApp`} aria-label={`Appeler ${name} sur WhatsApp`}>
          <Phone size={14} />
        </a>
      ) : (
        <span className={`${base} ${off}`} title="Pas de numéro WhatsApp pour le joueur">
          <Phone size={14} />
        </span>
      )}
      {parent ? (
        <a href={parent.url} target="_blank" rel="noopener noreferrer" className={`${base} ${on}`} title={`Appeler ${parent.name} (parent) sur WhatsApp`} aria-label={`Appeler ${parent.name}, parent de ${name}, sur WhatsApp`}>
          <PhoneCall size={14} />
        </a>
      ) : (
        <span className={`${base} ${off}`} title="Pas de numéro WhatsApp pour un parent">
          <PhoneCall size={14} />
        </span>
      )}
    </span>
  );
}

/**
 * La visio de départ : une case que seul un admin coche, et à côté où en est
 * le rendez-vous que Jarvis cale avec le joueur (0055). « Proposer » envoie le
 * message d'accueil à un joueur qui ne l'a pas eu.
 */
export function KickoffBox({
  playerId,
  doneAt,
  booking,
  canEdit,
}: {
  playerId: string;
  doneAt: string | null;
  booking: HomeRow["kickoffBooking"];
  canEdit: boolean;
}) {
  const [checked, setChecked] = useState(Boolean(doneAt));
  const [asked, setAsked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const status = asked ? "asked" : (booking?.status ?? null);
  const slot = status === "scheduled" && booking?.startsAt ? formatSlotShortFr(booking.startsAt) : null;
  const canPropose = canEdit && !checked && (status === null || status === "manual");
  const label = checked ? "Faite" : slot ?? (status === "asked" ? "Créneau demandé" : status === "manual" ? "À caler" : "À faire");
  const hint = doneAt
    ? `Faite le ${formatDateFr(doneAt.slice(0, 10))}`
    : slot
      ? "Visio calée, dans l'agenda"
      : status === "asked"
        ? "Message envoyé, en attente de sa réponse"
        : status === "manual"
          ? "Jarvis n'a pas trouvé de créneau : réponds-lui dans le fil"
          : "Visio de départ à faire";
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      <label className={`inline-flex items-center gap-1.5 ${canEdit ? "cursor-pointer" : ""}`} title={hint}>
        <input
          type="checkbox"
          checked={checked}
          disabled={!canEdit || isPending}
          onChange={(e) => {
            const next = e.target.checked;
            setChecked(next);
            startTransition(async () => {
              const r = await setKickoffDone(playerId, next);
              if (!r.ok) setChecked(!next);
            });
          }}
          className="h-4 w-4 accent-[#0f2a4a]"
        />
        <span
          className={`whitespace-nowrap text-[11px] font-semibold ${
            checked ? "text-success" : slot ? "text-navy-800" : status === "asked" ? "text-navy-400" : "text-warning"
          }`}
        >
          {label}
        </span>
      </label>
      {canPropose && (
        <button
          type="button"
          disabled={isPending}
          title={error ?? "Lui envoyer le message qui demande un créneau d'une heure"}
          onClick={() =>
            startTransition(async () => {
              const r = await proposeKickoff(playerId);
              setAsked(r.ok);
              setError(r.ok ? null : (r.error ?? "Message non envoyé."));
            })
          }
          className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold disabled:opacity-50 ${
            error ? "bg-danger-soft text-danger" : "bg-navy-50 text-navy-800 hover:bg-navy-100"
          }`}
        >
          {isPending ? "Envoi…" : (error ?? "Proposer")}
        </button>
      )}
    </span>
  );
}

/** Une semaine passée : pointages et bilan. */
export function WeekHistoryCell({ cell }: { cell: WeekCell }) {
  if (cell.planned === 0) return <span className="text-xs text-navy-200">—</span>;
  const r = cell.done / cell.planned;
  const tone = r >= 0.8 ? "bg-success-soft text-success" : r >= 0.6 ? "bg-warning-soft text-warning" : "bg-danger-soft text-danger";
  return (
    <span className="inline-flex items-center gap-1">
      <span className={`rounded px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${tone}`}>
        {cell.done}/{cell.planned}
      </span>
      <span
        title={cell.review ? "Bilan rendu" : "Pas de bilan"}
        className={`h-1.5 w-1.5 rounded-full ${cell.review ? "bg-navy-800" : "bg-navy-100"}`}
      />
    </span>
  );
}

/**
 * Le bilan dans le tableau : un tiret s'il n'y en a pas, « Fait » en vert
 * sinon (avec un point orange tant qu'il n'a pas de réponse). Un clic ouvre
 * le bilan dans une petite bulle, où l'on peut répondre sans changer de page.
 */
export function ReviewCell({ review }: { review: ReviewDetail | null }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!review) return <span className="text-xs text-navy-300">—</span>;
  const replied = Boolean(review.coachReply.trim());
  const health = review.healthStatus ? REVIEW_HEALTH_LABELS[review.healthStatus] : null;
  return (
    <span ref={ref} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        title={replied ? "Bilan rendu et répondu" : "Bilan rendu, pas encore répondu"}
        className="inline-flex items-center gap-1.5 rounded-md bg-success-soft px-2 py-0.5 text-[11.5px] font-bold text-success hover:brightness-95"
      >
        <Check size={12} />
        Fait
        {!replied && <span aria-label="à répondre" className="h-1.5 w-1.5 rounded-full bg-accent" />}
      </button>
      {open && (
        <span className="absolute left-0 top-full z-30 mt-1 block w-80 whitespace-normal rounded-xl border border-navy-100 bg-white p-3 text-left shadow-lg">
          <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.1em] text-navy-400">
            Bilan · semaine du {formatDateFr(review.weekStart)}
          </span>
          <span className="block text-[12.5px] text-navy-700">
            <b className="text-success">Bien fait : </b>
            {review.wentWell || "—"}
          </span>
          <span className="mt-1 block text-[12.5px] text-navy-700">
            <b className="text-warning">À améliorer : </b>
            {review.toImprove || "—"}
          </span>
          {health && (
            <span className="mt-1 block text-[12.5px] text-navy-700">
              <b className={review.healthStatus === "ok" ? "text-success" : "text-danger"}>Santé : {health}</b>
              {review.healthNote ? ` — ${review.healthNote}` : ""}
            </span>
          )}
          <ReviewReplyBox reviewId={review.id} initialReply={review.coachReply} />
        </span>
      )}
    </span>
  );
}
