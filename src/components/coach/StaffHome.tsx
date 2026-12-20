"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronLeft, ChevronRight, ListChecks, Pencil, RefreshCw, Route, Send, Sparkles, X } from "lucide-react";
import { refreshGroupBrief } from "@/app/actions/home";
import { sendConversationMessage } from "@/app/actions/messages";
import { StatStrip } from "@/components/ui/StatStrip";
import { JarvisAvatar } from "@/components/coach/JarvisAvatar";
import { PlayerAvatar } from "@/components/coach/PlayerAvatar";
import { PlayerNoteButton } from "@/components/coach/PlayerNoteButton";
import { JarvisChat } from "@/components/coach/JarvisChat";
import {
  CallLinks,
  KickoffBox,
  OfferCell,
  OfferMark,
  ReviewCell,
  ScoreCell,
  Sparkline,
  WeekHistoryCell,
} from "@/components/coach/HomeCells";
import { MESSAGE_MAX_LENGTH, channelKey } from "@/lib/constants";
import { formatPercent } from "@/lib/discipline";
import { formatAgoFr } from "@/lib/dates";
import type { StaffNote } from "@/lib/player-notes";
import type { ThreadLine } from "@/lib/recent-thread";
import { HISTORY_WEEK_CHOICES, type HomeRow } from "@/lib/staff-overview";
import type { BriefAction, BriefRecommendation } from "@/lib/briefs";
import { integrationProgress, type IntegrationRow } from "@/lib/integration";
import { IntegrationBoard } from "./IntegrationBoard";
import { PlayerSearch } from "./PlayerSearch";

export interface HomeGroup {
  id: string;
  name: string;
  staffNames: string;
  isMine: boolean;
}

export interface HomeBrief {
  summary: string;
  recommendations: BriefRecommendation[];
  createdAt: string;
}

export interface HomeJournalEntry {
  id: string;
  actorName: string;
  actorKind: string;
  summary: string;
  at: string;
}

/** Identifiant du groupe fantôme des joueurs sans groupe. */
export const NO_GROUP_ID = "none";

type Scope = "todo" | "all";
/** Les deux tableaux de l'accueil : le suivi du jour, le parcours d'intégration (semaines A à E). */
type View = "suivi" | "integration";
type OfferFilter = "all" | "perf" | "formation";

interface RecoView {
  key: string;
  playerId: string | null;
  name: string;
  firstName: string;
  lastName: string;
  offer: HomeRow["offer"] | null;
  title: string;
  why: string;
  message: string | null;
  action: BriefAction;
  ficheHref: string | null;
  /** les derniers messages du fil Global, du plus ancien au plus récent */
  history?: ThreadLine[];
}

// ---------------------------------------------------------------------------
// Petites briques
// ---------------------------------------------------------------------------

function FilterGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex shrink-0 flex-col gap-1.5">
      {/* téléphone : les filtres sur une ligne, sans étiquette */}
      <span className="hidden text-[10.5px] font-bold uppercase tracking-[0.1em] text-navy-400 md:block">{label}</span>
      <div className="inline-flex rounded-xl bg-cream p-1">{children}</div>
    </div>
  );
}

function Segment({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`inline-flex min-h-8 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-[12.5px] font-semibold transition-colors ${
        on ? "bg-white text-navy-900 shadow-sm" : "text-navy-500 hover:text-navy-900"
      }`}
    >
      {children}
    </button>
  );
}

/** Le choix du tableau (suivi du jour ou parcours d'intégration), en tête à côté de la loupe. */
function ViewSwitch({ view, onChange }: { view: View; onChange: (v: View) => void }) {
  const choices = [
    { key: "suivi", label: "Suivi", Icon: ListChecks },
    { key: "integration", label: "Intégration", Icon: Route },
  ] as const;
  return (
    <div
      role="group"
      aria-label="Tableau affiché"
      className="grid w-full grid-cols-2 rounded-full border border-sand bg-white p-1 shadow-[0_8px_20px_-14px_rgba(15,42,74,0.4)] sm:inline-flex sm:w-auto"
    >
      {choices.map(({ key, label, Icon }) => (
        <button
          key={key}
          type="button"
          onClick={() => onChange(key)}
          aria-pressed={view === key}
          className={`inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[13px] font-bold transition-colors sm:h-[34px] ${
            view === key ? "bg-navy-800 text-white" : "text-navy-500 hover:text-navy-900"
          }`}
        >
          <Icon size={16} strokeWidth={2.2} aria-hidden />
          {label}
        </button>
      ))}
    </div>
  );
}

function Count({ n, on }: { n: number; on: boolean }) {
  return (
    <span className={`rounded-full px-1.5 text-[11px] font-bold tabular-nums ${on ? "bg-accent text-white" : "bg-sand text-navy-500"}`}>
      {n}
    </span>
  );
}

/** Récent = dans les 7 derniers jours. */
const HEALTH_RECENT_MS = 7 * 86_400_000;

/**
 * L'état de santé d'un joueur, en un mot : blessé, douleur, gêne, vacances,
 * ou OK. Sources : la disponibilité posée par le staff, le dernier check-in
 * douleur (7 jours) et la question santé du dernier bilan.
 */
function HealthCell({ row }: { row: HomeRow }) {
  const recentPain =
    row.pain && Date.now() - new Date(row.pain.at).getTime() <= HEALTH_RECENT_MS ? row.pain.score : null;
  if (row.availability === "injured") return <Tag tone="red">Blessé</Tag>;
  if (row.availability === "vacation") return <Tag tone="grey">Vacances</Tag>;
  if (recentPain !== null && recentPain >= 5) return <Tag tone="red">Douleur</Tag>;
  if (row.reviewHealth === "blessure") return <Tag tone="red">Blessure signalée</Tag>;
  if ((recentPain !== null && recentPain >= 3) || row.reviewHealth === "gene") {
    return <Tag tone="amber">Gêne</Tag>;
  }
  return (
    <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-success">
      <span className="h-1.5 w-1.5 rounded-full bg-success" />
      OK
    </span>
  );
}

/**
 * La dernière note de douleur, seule dans sa colonne : la note et son âge.
 * En couleur si elle est récente (7 j), en gris sinon — une vieille note ne
 * dit plus rien de l'état du jour.
 */
function PainCell({ pain }: { pain: HomeRow["pain"] }) {
  if (!pain) return <span className="text-xs text-navy-300">—</span>;
  const recent = Date.now() - new Date(pain.at).getTime() <= HEALTH_RECENT_MS;
  const tone = !recent
    ? "text-navy-300"
    : pain.score >= 5
      ? "text-danger"
      : pain.score >= 3
        ? "text-warning"
        : "text-navy-900";
  return (
    <span className="inline-flex items-baseline gap-1.5 whitespace-nowrap">
      <span className={`text-[13px] font-bold tabular-nums ${tone}`}>{pain.score}/10</span>
      <span className="text-[11px] text-navy-300">{formatAgoFr(pain.at)}</span>
    </span>
  );
}

function Tag({ tone, children }: { tone: "red" | "amber" | "grey" | "navy" | "line"; children: React.ReactNode }) {
  const look = {
    red: "bg-danger-soft text-danger",
    amber: "bg-warning-soft text-warning",
    grey: "bg-navy-50 text-navy-500",
    navy: "bg-navy-800 text-white",
    line: "ring-1 ring-inset ring-navy-200 text-navy-500",
  }[tone];
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-bold ${look}`}>
      {children}
    </span>
  );
}

function DisciplineBar({ value, frozen }: { value: number | null; frozen: boolean }) {
  if (frozen) return <span className="text-xs text-navy-300">gelée</span>;
  if (value === null) return <span className="text-xs text-navy-300">—</span>;
  const pct = Math.round(value * 100);
  const color = pct < 60 ? "text-danger" : pct < 80 ? "text-warning" : "text-navy-900";
  return <span className={`inline-block w-11 text-[13px] font-bold tabular-nums ${color}`}>{pct} %</span>;
}

/** L'action principale d'une ligne : la première alerte dit où aller. */
function primaryAction(row: HomeRow): { label: string; href: string; tone: "danger" | "primary" | "ghost" } | null {
  const a = row.alerts[0];
  if (!a) return null;
  const fiche = `/coach/joueurs/${row.id}`;
  switch (a.key) {
    case "message":
      return { label: "Répondre", href: `${fiche}?onglet=messages&canal=${channelKey(row.unreadChannel)}`, tone: "danger" };
    case "review-reply":
      return { label: "Lire le bilan", href: `${fiche}?onglet=semaine`, tone: "primary" };
    case "pain":
      return { label: "Prendre des nouvelles", href: `${fiche}?onglet=messages`, tone: "primary" };
    case "hidden-sessions":
    case "no-basket":
    case "no-physique":
      return { label: "Programme", href: `${fiche}?onglet=programme`, tone: "ghost" };
    case "planning-empty":
      return { label: "Planning", href: `${fiche}?onglet=semaine`, tone: "ghost" };
    case "dropout":
      return { label: "Proposer une visio", href: "/coach/aujourdhui#decrochage", tone: "primary" };
    default:
      return { label: "Écrire", href: `${fiche}?onglet=messages`, tone: "ghost" };
  }
}

/**
 * Le rendez-vous des rapports aux parents (le 28 de chaque mois) : un compte à
 * rebours en jours, qui ouvre la section Rapports de l'onglet Jarvis. Il passe
 * à l'orange quand l'envoi approche ou que des rapports attendent.
 */
function ReportCountdown({ due }: { due: { days: number; dateLabel: string; pending: number } }) {
  const urgent = due.pending > 0 || due.days <= 2;
  const badge = due.days === 0 ? "J" : `J-${due.days}`;
  const main =
    due.pending > 0
      ? `${due.pending} rapport${due.pending > 1 ? "s" : ""} à envoyer`
      : due.days === 0
        ? "C'est aujourd'hui"
        : `Dans ${due.days} jour${due.days > 1 ? "s" : ""}`;
  return (
    <Link
      href="/coach/aujourdhui?section=rapports"
      className="group inline-flex min-h-11 min-w-0 items-center gap-2 rounded-2xl border border-sand bg-white py-2 pl-1.5 pr-2.5 text-navy-900 shadow-[0_8px_20px_-14px_rgba(15,42,74,0.4)] transition-shadow hover:shadow-[0_12px_26px_-14px_rgba(15,42,74,0.55)] md:gap-3 md:pl-2 md:pr-3.5"
    >
      <span
        className={`flex h-9 min-w-9 shrink-0 items-center justify-center rounded-xl px-1.5 font-display text-[14px] font-extrabold tabular-nums text-white md:h-10 md:min-w-10 md:text-[15px] ${
          urgent ? "bg-accent" : "bg-navy-800"
        }`}
      >
        {badge}
      </span>
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="truncate text-[10px] font-extrabold uppercase tracking-[0.1em] text-accent">
          Rapports<span className="hidden 2xl:inline"> parents</span> · {due.dateLabel}
        </span>
        <span className="truncate text-[13px] font-extrabold">{main}</span>
      </span>
      <ChevronRight size={16} strokeWidth={2.4} aria-hidden className="hidden shrink-0 transition-transform group-hover:translate-x-0.5 md:block" />
    </Link>
  );
}

/**
 * Actualiser les recommandations du groupe affiché : Jarvis réécrit le brief
 * à partir de l'état du moment (20 à 50 s). L'icône tourne pendant ce temps.
 */
function RefreshBriefButton({ groupId, disabled }: { groupId: string; disabled: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const label = pending
    ? "Jarvis réécrit les recommandations…"
    : disabled
      ? "Jarvis n'est pas branché (clé API absente)"
      : "Actualiser les recommandations";
  return (
    <span className="relative flex self-stretch">
      <button
        type="button"
        aria-label={label}
        title={error ?? label}
        disabled={disabled || pending}
        onClick={() =>
          start(async () => {
            setError(null);
            setDone(false);
            const r = await refreshGroupBrief(groupId);
            if (r.ok) setDone(true);
            else setError(r.error);
          })
        }
        className={`flex w-12 items-center justify-center rounded-r-2xl border-l border-sand transition-colors hover:bg-cream disabled:cursor-not-allowed disabled:opacity-60 ${
          error ? "text-danger" : "text-navy-600 hover:text-accent"
        }`}
      >
        <RefreshCw size={18} strokeWidth={2.2} className={pending ? "animate-spin" : ""} />
      </button>
      {(pending || done || error) && (
        <span
          role="status"
          className={`absolute right-0 top-full mt-1.5 whitespace-nowrap text-[11px] font-semibold ${
            error ? "text-danger" : done && !pending ? "text-success" : "text-navy-400"
          }`}
        >
          {pending ? "Jarvis réfléchit…" : error ? error : "Recommandations à jour"}
        </span>
      )}
    </span>
  );
}

function ActionLink({ action }: { action: ReturnType<typeof primaryAction> }) {
  if (!action) return <span className="text-xs text-navy-300">à jour</span>;
  const look = {
    danger: "bg-accent text-white hover:opacity-90",
    primary: "bg-navy-800 text-white hover:bg-navy-700",
    ghost: "bg-navy-50 text-navy-700 hover:bg-navy-100",
  }[action.tone];
  return (
    <Link
      href={action.href}
      className={`inline-flex min-h-8 items-center whitespace-nowrap rounded-full px-3 py-1 text-[11.5px] font-bold transition-colors ${look}`}
    >
      {action.label}
    </Link>
  );
}

// ---------------------------------------------------------------------------
// Une recommandation dans le volet Jarvis
// ---------------------------------------------------------------------------

/**
 * Les derniers échanges du fil, au-dessus de la suggestion : on relit ce que
 * le joueur a dit (et ce qu'on lui a répondu) avant d'envoyer. Les messages du
 * joueur ou d'un parent sont à gauche sur fond crème, ceux du staff à droite.
 */
function ThreadPreview({ lines, firstName }: { lines: ThreadLine[]; firstName: string }) {
  const label = { player: firstName || "Joueur", parent: "Parent", staff: "Staff", system: "Rappel auto" };
  return (
    <div className="mt-2.5">
      <p className="mb-1 text-[10px] font-extrabold uppercase tracking-[0.1em] text-navy-400">Derniers échanges</p>
      {lines.length === 0 ? (
        <p className="text-[12px] text-navy-400">Aucun message dans le fil Global.</p>
      ) : (
        <ul className="space-y-1">
          {lines.map((l) => {
            const family = l.from === "player" || l.from === "parent";
            return (
              <li key={`${l.at}-${l.from}`} className={`flex ${family ? "justify-start" : "justify-end"}`}>
                <span
                  className={`max-w-[88%] rounded-xl px-2.5 py-1.5 text-[12.5px] leading-snug ${
                    family ? "bg-cream text-navy-900" : "bg-white text-navy-600 ring-1 ring-navy-100"
                  }`}
                >
                  <span className="mr-1.5 text-[10.5px] font-bold text-navy-400">
                    {label[l.from]} · {formatAgoFr(l.at)}
                  </span>
                  <span className="line-clamp-3">{l.body}</span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mb-1 mt-2.5 text-[10px] font-extrabold uppercase tracking-[0.1em] text-accent">Suggestion de Jarvis</p>
    </div>
  );
}

function RecoCard({ reco }: { reco: RecoView }) {
  const [draft, setDraft] = useState(reco.message ?? "");
  const [editing, setEditing] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function send() {
    if (!reco.playerId) return;
    setError(null);
    startTransition(async () => {
      const result = await sendConversationMessage(reco.playerId!, draft, "global");
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSent(true);
      setEditing(false);
    });
  }

  return (
    <article className="rounded-2xl border border-navy-100 bg-white p-3.5">
      <div className="flex items-center gap-2.5">
        {reco.playerId ? (
          <PlayerAvatar firstName={reco.firstName} lastName={reco.lastName} size="sm" />
        ) : (
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-navy-800 text-white">
            <Sparkles size={14} />
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13.5px] font-bold text-navy-900">
            {reco.playerId ? reco.name : "Le groupe"}
          </span>
          <span className="block truncate text-[12px] text-navy-500">{reco.title}</span>
        </span>
        {reco.offer && <OfferMark offer={reco.offer} />}
      </div>
      <p className="mt-2 text-[12.5px] leading-snug text-navy-500">{reco.why}</p>

      {reco.playerId && reco.message !== null && !sent && (
        <ThreadPreview lines={reco.history ?? []} firstName={reco.firstName} />
      )}

      {reco.message !== null && !sent && (
        <div className="mt-2">
          {editing ? (
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value.slice(0, MESSAGE_MAX_LENGTH))}
              rows={3}
              autoFocus
              className="w-full rounded-xl border border-navy-200 bg-white px-3 py-2 text-[13px] text-navy-900 focus:border-navy-600 focus:outline-none"
            />
          ) : (
            <p className="rounded-xl bg-navy-50 px-3 py-2 text-[13px] leading-snug text-navy-900">{draft}</p>
          )}
          <p className="mt-1 text-[10.5px] text-navy-300">Fil Global · lu aussi par les parents</p>
        </div>
      )}
      {error && <p className="mt-1.5 text-[11px] font-semibold text-danger">{error}</p>}

      <div className="mt-2.5 flex flex-wrap items-center justify-end gap-1.5">
        {reco.ficheHref && (
          <Link
            href={reco.ficheHref}
            className={`inline-flex min-h-8 items-center gap-0.5 text-[11.5px] font-semibold ${
              reco.message === null && reco.action === "message"
                ? "rounded-full bg-danger px-3 py-1 text-white hover:opacity-90"
                : "mr-auto text-navy-500 hover:text-navy-800"
            }`}
          >
            {reco.action === "assign_session"
              ? "Ouvrir le programme"
              : reco.message === null && reco.action === "message"
                ? "Ouvrir le fil"
                : "Voir la fiche"}
            <ChevronRight size={13} />
          </Link>
        )}
        {reco.message !== null && !sent && (
          <>
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              disabled={isPending}
              className="inline-flex min-h-8 items-center gap-1 rounded-full bg-navy-50 px-3 py-1 text-[11.5px] font-bold text-navy-700 hover:bg-navy-100"
            >
              <Pencil size={11} />
              {editing ? "Aperçu" : "Modifier"}
            </button>
            <button
              type="button"
              onClick={send}
              disabled={isPending || !draft.trim()}
              className="inline-flex min-h-8 items-center gap-1 rounded-full bg-navy-800 px-3 py-1 text-[11.5px] font-bold text-white hover:bg-navy-700 disabled:opacity-60"
            >
              <Send size={11} />
              {isPending ? "Envoi…" : "Envoyer"}
            </button>
          </>
        )}
        {sent && (
          <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-success">
            <Check size={13} /> Envoyé
          </span>
        )}
      </div>
    </article>
  );
}

// ---------------------------------------------------------------------------
// L'accueil
// ---------------------------------------------------------------------------

/**
 * L'accueil du staff en vue tableau : un groupe à la fois, tous ses joueurs
 * en lignes, une colonne par signal, l'action à droite. Le volet « Jarvis »
 * se pose par-dessus (bouton en tête) : le mot du matin, les recommandations
 * avec leurs messages prêts à envoyer, et le journal du jour. Sans brief du
 * matin (clé API absente, ou pas encore 7h), le volet montre les messages à
 * trous de la couche 1.
 */
export function StaffHome({
  groups,
  rows,
  integration,
  initialView = "suivi",
  notesByPlayer,
  briefs,
  journalToday,
  briefConfigured,
  isAdmin,
  todayLabel,
  initialGroupId,
  weeks,
  viewerFirstName,
  initialPanelOpen = false,
  initialHistoryOpen = false,
  recentThreads = {},
  reportDue,
}: {
  groups: HomeGroup[];
  rows: HomeRow[];
  /** parcours d'intégration par joueur (semaines A à E) */
  integration: Record<string, IntegrationRow>;
  /** tableau ouvert à l'arrivée (`?vue=integration`) */
  initialView?: View;
  /** notes privées « À savoir » par joueur (icône feuille) */
  notesByPlayer: Record<string, StaffNote[]>;
  briefs: Record<string, HomeBrief>;
  journalToday: HomeJournalEntry[];
  briefConfigured: boolean;
  isAdmin: boolean;
  todayLabel: string;
  initialGroupId: string;
  /** semaines d'historique chargées */
  weeks: number;
  /** prénom du lecteur, pour « Bonjour Lucas » */
  viewerFirstName: string;
  /** volet Jarvis ouvert à l'arrivée (lien de la barre latérale) */
  initialPanelOpen?: boolean;
  /** l'historique s'ouvre d'entrée quand une durée est demandée dans l'URL */
  initialHistoryOpen?: boolean;
  /** derniers messages du fil Global des joueurs cités par le brief */
  recentThreads?: Record<string, ThreadLine[]>;
  /** prochain envoi des rapports aux parents (le 28) et rapports prêts */
  reportDue: { days: number; dateLabel: string; pending: number };
}) {
  const router = useRouter();
  const scroller = useRef<HTMLDivElement>(null);
  const [groupId, setGroupId] = useState(initialGroupId);
  const [view, setView] = useState<View>(initialView);
  const [scope, setScope] = useState<Scope>("todo");
  const [offer, setOffer] = useState<OfferFilter>("all");
  const [panelOpen, setPanelOpen] = useState(initialPanelOpen);
  const [showHistory, setShowHistory] = useState(initialHistoryOpen);
  const scrollTable = (dx: number) => scroller.current?.scrollBy({ left: dx, behavior: "smooth" });

  useEffect(() => {
    if (!panelOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setPanelOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [panelOpen]);

  const group = groups.find((g) => g.id === groupId) ?? groups[0];
  const groupRows = useMemo(
    () => rows.filter((r) => (r.groupId ?? NO_GROUP_ID) === (group?.id ?? NO_GROUP_ID)),
    [rows, group]
  );
  const todoRows = groupRows.filter((r) => r.alerts.length > 0);
  // la visio de départ ne concerne que les joueurs arrivés après la règle
  const showKickoff = groupRows.some((r) => r.kickoffExpected);
  const visible = (scope === "todo" ? todoRows : groupRows).filter(
    (r) => offer === "all" || r.offer === offer
  );

  // ---- les chiffres du groupe
  const unreadCount = groupRows.filter((r) => r.unread).length;
  const toReply = groupRows.filter((r) => r.review === "to-reply").length;
  const expected = groupRows.filter((r) => r.availability === "available");
  const received = expected.filter((r) => r.review === "to-reply" || r.review === "replied").length;
  const scored = expected.filter((r) => r.discipline !== null);
  const avg = scored.length ? scored.reduce((s, r) => s + (r.discipline ?? 0), 0) / scored.length : null;
  const upToDate = groupRows.length - todoRows.length;
  const perfCount = groupRows.filter((r) => r.offer === "perf").length;
  const formationCount = groupRows.length - perfCount;

  // ---- les chiffres du parcours d'intégration
  const journeys = groupRows.map((r) => integration[r.id]).filter((r) => r?.start).map(integrationProgress);
  const finishedCount = journeys.filter((j) => j.finished).length;
  const lateCount = journeys.filter((j) => j.late > 0).length;

  // ---- le volet Jarvis : le brief du jour, sinon la couche 1
  const brief = group ? briefs[group.id] : undefined;
  const rowById = new Map(groupRows.map((r) => [r.id, r]));
  const recos: RecoView[] = brief
    ? brief.recommendations.map((r, i) => {
        const row = r.playerId ? rowById.get(r.playerId) : undefined;
        return {
          key: `b-${i}`,
          playerId: row ? row.id : null,
          name: row ? `${row.firstName} ${row.lastName}` : "",
          firstName: row?.firstName ?? "",
          lastName: row?.lastName ?? "",
          offer: row?.offer ?? null,
          title: r.title,
          why: r.why,
          message: r.message,
          action: r.action,
          ficheHref: row
            ? `/coach/joueurs/${row.id}?onglet=${r.action === "assign_session" ? "programme" : "messages"}`
            : null,
          history: row ? recentThreads[row.id] : undefined,
        };
      })
    : todoRows
        .filter((r) => r.unread || r.suggestion)
        .map((r) =>
          r.unread
            ? // un message attend : on y répond dans le fil, pas avec un modèle
              {
                key: `u-${r.id}`,
                playerId: r.id,
                name: `${r.firstName} ${r.lastName}`,
                firstName: r.firstName,
                lastName: r.lastName,
                offer: r.offer,
                title: "Répondre à son message",
                why: r.lastMessagePreview ? `« ${r.lastMessagePreview} »` : "Un message attend dans le fil.",
                message: null,
                action: "message" as const,
                ficheHref: `/coach/joueurs/${r.id}?onglet=messages&canal=${channelKey(r.unreadChannel)}`,
              }
            : {
                key: `s-${r.id}`,
                playerId: r.id,
                name: `${r.firstName} ${r.lastName}`,
                firstName: r.firstName,
                lastName: r.lastName,
                offer: r.offer,
                title: r.suggestion!.label,
                why: r.alerts.map((a) => a.label).join(" · "),
                message: r.suggestion!.text,
                action: "message" as const,
                ficheHref: `/coach/joueurs/${r.id}?onglet=messages`,
              }
        );

  // la loupe cherche dans tous les joueurs de l'accueil, tous groupes confondus
  const groupNameOf = new Map(groups.map((g) => [g.id, g.name]));
  const searchable = rows
    .map((r) => ({
      id: r.id,
      name: `${r.firstName} ${r.lastName}`.trim(),
      hint: [groupNameOf.get(r.groupId ?? NO_GROUP_ID) ?? null, r.offer === "perf" ? "Perf" : "Formation"]
        .filter(Boolean)
        .join(" · "),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "fr"));

  return (
    <>
      <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div className="w-full sm:w-auto">
          <p className="text-[12px] font-bold uppercase tracking-[0.08em] text-accent">{todayLabel}</p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h1 className="font-display text-[26px] font-extrabold uppercase leading-none tracking-wide text-navy-900 sm:text-[32px] lg:text-[36px]">
              {viewerFirstName ? `Bonjour ${viewerFirstName}` : (group?.name ?? "Accueil")}
            </h1>
            <PlayerSearch players={searchable} />
            <ViewSwitch view={view} onChange={setView} />
          </div>
          <p className="mt-1.5 text-[12.5px] text-navy-400 sm:text-sm">
            {group?.name ?? "Accueil"}
            {group?.staffNames ? ` · ${group.staffNames}` : ""} · {groupRows.length} joueur
            {groupRows.length > 1 ? "s" : ""}
            {groupRows.length > 0 ? `, ${perfCount} perf et ${formationCount} formation` : ""}
          </p>
        </div>
        {/* téléphone : les trois boutons sur une ligne ; ordinateur : inchangé */}
        <div className="grid w-full grid-cols-2 gap-2 md:flex md:w-auto md:flex-wrap md:items-center">
        <ReportCountdown due={reportDue} />
        {/* une seule carte : à gauche on ouvre les recommandations, à droite (zone à part,
            séparée d'un trait) on les actualise — assez loin l'une de l'autre pour ne pas se tromper */}
        <div className="flex min-h-11 min-w-0 items-stretch rounded-2xl border border-sand bg-white shadow-[0_8px_20px_-14px_rgba(15,42,74,0.4)]">
        <button
          type="button"
          onClick={() => setPanelOpen(true)}
          className="group inline-flex min-w-0 flex-1 items-center gap-2 rounded-l-2xl py-2 pl-1.5 pr-3 text-left text-navy-900 transition-colors hover:bg-cream/60 md:gap-3 md:pl-2 md:pr-4"
        >
          <JarvisAvatar bare pose="happy" size={34} />
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="truncate text-[10px] font-extrabold uppercase tracking-[0.1em] text-accent">
              Jarvis<span className="hidden md:inline"> · ce matin</span>
            </span>
            <span className="truncate text-[13px] font-extrabold">
              {recos.length > 0
                ? `${recos.length} recommandation${recos.length > 1 ? "s" : ""}`
                : "Parler à Jarvis"}
            </span>
          </span>
        </button>
        {group && group.id !== NO_GROUP_ID && (
          <RefreshBriefButton groupId={group.id} disabled={!briefConfigured} />
        )}
        </div>
        </div>
      </header>

      {/* ---- les chiffres du groupe ---- */}
      <StatStrip
        className="mb-5"
        items={
          view === "integration"
            ? [
                { label: "En parcours", value: `${journeys.length - finishedCount}`, hint: `sur ${groupRows.length}` },
                { label: "En retard", value: `${lateCount}`, tone: lateCount > 0 ? "danger" : "default" },
                { label: "Terminés", value: `${finishedCount}` },
              ]
            : [
                {
                  label: "À répondre",
                  value: `${unreadCount}`,
                  tone: unreadCount > 0 ? "danger" : "default",
                },
                { label: "Bilans à répondre", value: `${toReply}` },
                { label: "Bilans reçus", value: `${received}/${expected.length}` },
                { label: "Discipline moyenne", value: formatPercent(avg) },
                { label: "Joueurs à jour", value: `${upToDate}`, hint: `sur ${groupRows.length}` },
              ]
        }
      />

      {/* ---- filtres : une barre, trois groupes étiquetés, défilement à droite ---- */}
      <div className="scrollbar-none shadow-soft mb-4 flex flex-nowrap items-end gap-x-2 gap-y-3 overflow-x-auto rounded-[18px] bg-white px-2 py-2 md:flex-wrap md:gap-x-6 md:overflow-visible md:px-4 md:py-3">
        {groups.length > 1 && (
          <FilterGroup label="Groupe">
            {groups.map((g) => (
              <Segment key={g.id} on={g.id === group?.id} onClick={() => setGroupId(g.id)}>
                {g.name}
              </Segment>
            ))}
          </FilterGroup>
        )}
        {view === "suivi" && (
        <FilterGroup label="Afficher">
          <Segment on={scope === "todo"} onClick={() => setScope("todo")}>
            À traiter <Count n={todoRows.length} on={scope === "todo"} />
          </Segment>
          <Segment on={scope === "all"} onClick={() => setScope("all")}>
            Tous <Count n={groupRows.length} on={scope === "all"} />
          </Segment>
        </FilterGroup>
        )}
        <FilterGroup label="Offre">
          <Segment on={offer === "all"} onClick={() => setOffer("all")}>
            Toutes
          </Segment>
          <Segment on={offer === "perf"} onClick={() => setOffer("perf")}>
            Perf <Count n={perfCount} on={offer === "perf"} />
          </Segment>
          <Segment on={offer === "formation"} onClick={() => setOffer("formation")}>
            Formation <Count n={formationCount} on={offer === "formation"} />
          </Segment>
        </FilterGroup>
        <span className={view === "suivi" ? "hidden md:contents" : "hidden"}>
          {/* l'historique est masqué d'entrée : un clic sur une durée l'affiche */}
          <FilterGroup label="Historique">
            <Segment on={!showHistory} onClick={() => setShowHistory(false)}>
              Masqué
            </Segment>
            {HISTORY_WEEK_CHOICES.map((n) => (
              <Segment
                key={n}
                on={showHistory && n === weeks}
                onClick={() => {
                  setShowHistory(true);
                  if (n !== weeks) router.push(`/coach?semaines=${n}`);
                }}
              >
                {n === 8 ? "8 semaines" : n === 13 ? "3 mois" : "6 mois"}
              </Segment>
            ))}
          </FilterGroup>
          {showHistory && (
            <span className="inline-flex items-end gap-1.5 self-end">
              <button
                type="button"
                onClick={() => scrollTable(-480)}
                className="inline-flex h-9 items-center gap-1 rounded-xl bg-cream px-3 text-[12px] font-semibold text-navy-600 hover:bg-sand"
              >
                <ChevronLeft size={14} /> Aujourd&apos;hui
              </button>
              <button
                type="button"
                onClick={() => scrollTable(480)}
                className="inline-flex h-9 items-center gap-1 rounded-xl bg-cream px-3 text-[12px] font-semibold text-navy-600 hover:bg-sand"
              >
                Semaines passées <ChevronRight size={14} />
              </button>
            </span>
          )}
        </span>
      </div>
      {view === "integration" && (
        <IntegrationBoard
          rows={groupRows.filter((r) => offer === "all" || r.offer === offer)}
          integration={integration}
          isAdmin={isAdmin}
        />
      )}
      <div
        ref={scroller}
        className={`shadow-soft hidden overflow-x-auto rounded-[20px] bg-white ${view === "suivi" ? "md:block" : ""}`}
      >
        <table className="w-max min-w-full border-separate border-spacing-0 text-[12.5px]">
          <thead>
            <tr>
              {[
                "Joueur",
                "À savoir",
                "Offre",
                ...(showKickoff ? ["Visio départ"] : []),
                "Santé",
                "Douleur",
                "Discipline",
                "Semaine",
                "Bilan",
                "Scoring",
                "Échange",
                "Action",
                "Appeler",
              ].map((h, i) => (
                <th
                  key={h}
                  scope="col"
                  className={`whitespace-nowrap border-b border-navy-100 bg-navy-50 px-3 py-2.5 text-left text-[10.5px] font-bold uppercase tracking-[0.1em] text-navy-400 ${
                    i === 0 ? "sticky left-0 z-20" : ""
                  }`}
                >
                  {h}
                </th>
              ))}
              {showHistory && visible[0]?.history.map((c) => (
                <th
                  key={c.weekStart}
                  scope="col"
                  className="whitespace-nowrap border-b border-l border-navy-100 bg-navy-50 px-3 py-2.5 text-left text-[10.5px] font-bold uppercase tracking-[0.1em] text-navy-400"
                >
                  Sem. {c.weekStart.slice(8, 10)}/{c.weekStart.slice(5, 7)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 && (
              <tr>
                <td colSpan={13} className="px-4 py-8 text-center text-sm text-navy-400">
                  {scope === "todo"
                    ? "Rien à traiter : messages lus, bilans répondus, plannings en place."
                    : "Aucun joueur."}
                </td>
              </tr>
            )}
            {visible.map((r) => {
              const frozen = r.availability !== "available";
              const silence = r.alerts.find((a) => a.key === "silence");
              return (
                <tr key={r.id} className="group">
                  <td
                    className={`sticky left-0 z-10 whitespace-nowrap border-b border-navy-50 bg-white px-3 py-2 group-hover:bg-navy-50 ${
                      r.critical ? "shadow-[inset_3px_0_0_0_#b91c1c]" : ""
                    }`}
                  >
                    <Link href={`/coach/joueurs/${r.id}`} className="inline-flex items-center gap-2.5 hover:underline">
                      <PlayerAvatar firstName={r.firstName} lastName={r.lastName} size="sm" alert={r.unread} />
                      <span className="font-bold text-navy-900">
                        {r.firstName} {r.lastName}
                      </span>
                    </Link>
                  </td>
                  <td className="border-b border-navy-50 px-3 py-2 group-hover:bg-navy-50/50">
                    <PlayerNoteButton
                      playerId={r.id}
                      playerName={`${r.firstName} ${r.lastName}`}
                      notes={notesByPlayer[r.id] ?? []}
                    />
                  </td>
                  <td className="whitespace-nowrap border-b border-navy-50 px-3 py-2 group-hover:bg-navy-50/50">
                    <OfferCell playerId={r.id} offer={r.offer} upsells={r.upsells} />
                  </td>
                  {showKickoff && (
                    <td className="border-b border-navy-50 px-3 py-2 group-hover:bg-navy-50/50">
                      {r.kickoffExpected && (
                        <KickoffBox playerId={r.id} doneAt={r.kickoffDoneAt} booking={r.kickoffBooking} canEdit={isAdmin} />
                      )}
                    </td>
                  )}
                  <td className="border-b border-navy-50 px-3 py-2 group-hover:bg-navy-50/50">
                    <HealthCell row={r} />
                  </td>
                  <td className="border-b border-navy-50 px-3 py-2 group-hover:bg-navy-50/50">
                    <PainCell pain={r.pain} />
                  </td>
                  <td className="border-b border-navy-50 px-3 py-2 group-hover:bg-navy-50/50">
                    <span className="inline-flex items-center gap-3">
                      <DisciplineBar value={r.discipline} frozen={frozen} />
                      {!frozen && <Sparkline history={r.history} trend={r.trend} />}
                    </span>
                  </td>
                  <td className="border-b border-navy-50 px-3 py-2 tabular-nums group-hover:bg-navy-50/50">
                    {frozen ? (
                      <span className="text-navy-300">—</span>
                    ) : r.weekPlanned === 0 ? (
                      <Tag tone="amber">Planning vide</Tag>
                    ) : (
                      <span className="font-semibold text-navy-900">
                        {r.weekDone} / {r.weekPlanned}
                      </span>
                    )}
                  </td>
                  <td className="border-b border-navy-50 px-3 py-2 group-hover:bg-navy-50/50">
                    <ReviewCell review={r.reviewDetail} />
                  </td>
                  <td className="border-b border-navy-50 px-3 py-2 group-hover:bg-navy-50/50">
                    <ScoreCell matches={r.matches} trend={r.scoreTrend} />
                  </td>
                  <td className="border-b border-navy-50 px-3 py-2 group-hover:bg-navy-50/50">
                    {r.unread && r.lastExchangeAt ? (
                      <Tag tone="red">Message · {formatAgoFr(r.lastExchangeAt)}</Tag>
                    ) : silence ? (
                      <Tag tone="amber">{silence.label}</Tag>
                    ) : r.lastExchangeAt ? (
                      <span className="text-xs text-navy-400">{formatAgoFr(r.lastExchangeAt)}</span>
                    ) : (
                      <span className="text-xs text-navy-300">aucun</span>
                    )}
                  </td>
                  <td className="border-b border-navy-50 px-3 py-2 group-hover:bg-navy-50/50">
                    <ActionLink action={primaryAction(r)} />
                  </td>
                  <td className="border-b border-navy-50 px-3 py-2 group-hover:bg-navy-50/50">
                    <CallLinks name={r.firstName} playerUrl={r.playerWhatsapp} parent={r.parentWhatsapp} />
                  </td>
                  {showHistory && r.history.map((c) => (
                    <td
                      key={c.weekStart}
                      className="border-b border-l border-navy-50 px-3 py-2 group-hover:bg-navy-50/50"
                    >
                      <WeekHistoryCell cell={c} />
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="sticky left-0 px-4 py-2 text-[11px] text-navy-300">
          {visible.length} ligne{visible.length > 1 ? "s" : ""} · urgences d&apos;abord · le nom ouvre la fiche
          {showHistory ? " · à droite, les semaines passées (pointages, point = bilan rendu)" : ""}
        </p>
      </div>

      {/* ---- la liste (téléphone) ---- */}
      <div className={view === "suivi" ? "space-y-2 md:hidden" : "hidden"}>
        {visible.length === 0 && (
          <p className="rounded-2xl border border-navy-100 bg-white px-4 py-6 text-center text-sm text-navy-400">
            {scope === "todo" ? "Rien à traiter aujourd'hui." : "Aucun joueur."}
          </p>
        )}
        {visible.map((r) => (
          <div
            key={r.id}
            className={`rounded-2xl border bg-white px-3 py-2.5 ${r.critical ? "border-l-4 border-danger/40 border-l-danger" : "border-navy-100"}`}
          >
            <div className="flex items-center gap-2.5">
              <PlayerAvatar firstName={r.firstName} lastName={r.lastName} alert={r.unread} />
              <Link href={`/coach/joueurs/${r.id}`} className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold text-navy-900">
                  {r.firstName} {r.lastName}
                </span>
                <span className="flex items-center gap-1.5 text-[11px] text-navy-400">
                  {formatPercent(r.discipline)} · {r.weekDone}/{r.weekPlanned}
                  {r.matches[0] && ` · ${r.matches[0].points} pts`}
                </span>
              </Link>
              <OfferCell playerId={r.id} offer={r.offer} upsells={r.upsells} />
              <PlayerNoteButton
                playerId={r.id}
                playerName={`${r.firstName} ${r.lastName}`}
                notes={notesByPlayer[r.id] ?? []}
              />
              <ActionLink action={primaryAction(r)} />
            </div>
            {/* une seule ligne sous le nom : les alertes (3 au plus), puis les appels */}
            <div className="mt-2 flex items-center gap-2">
              <div className="flex min-w-0 flex-1 flex-wrap gap-1">
                {r.alerts.slice(0, 3).map((a) => (
                  <Tag key={a.key} tone={a.severity === "danger" ? "red" : "amber"}>
                    {a.label}
                  </Tag>
                ))}
                {r.alerts.length > 3 && <Tag tone="grey">+{r.alerts.length - 3}</Tag>}
              </div>
              <CallLinks name={r.firstName} playerUrl={r.playerWhatsapp} parent={r.parentWhatsapp} />
            </div>
            {r.kickoffExpected && (
              <div className="mt-2">
                <KickoffBox playerId={r.id} doneAt={r.kickoffDoneAt} booking={r.kickoffBooking} canEdit={isAdmin} />
              </div>
            )}
          </div>
        ))}
      </div>

      {/* ---- le volet Jarvis, par-dessus ---- */}
      {panelOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <button
            type="button"
            aria-label="Fermer le volet"
            onClick={() => setPanelOpen(false)}
            className="absolute inset-0 bg-navy-900/40"
          />
          <aside
            role="dialog"
            aria-labelledby="claude-panel-title"
            className="relative flex h-full w-full max-w-[560px] flex-col bg-cream shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-navy-100 bg-white px-5 py-4">
              <h2 id="claude-panel-title" className="font-display flex items-center gap-2 text-[19px] font-bold uppercase tracking-wide text-navy-900">
                <JarvisAvatar size={30} />
                Jarvis · {group?.name ?? "Accueil"}
              </h2>
              <button
                type="button"
                onClick={() => setPanelOpen(false)}
                aria-label="Fermer"
                className="flex h-9 w-9 items-center justify-center rounded-full text-navy-500 hover:bg-navy-50"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
              {brief ? (
                <div className="rounded-2xl bg-navy-800 px-4 py-3.5 text-white">
                  <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-navy-300">
                    Le mot du matin · {formatAgoFr(brief.createdAt)}
                  </p>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-navy-100">{brief.summary}</p>
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-navy-200 bg-white px-4 py-3.5">
                  <p className="text-[13px] font-semibold text-navy-800">
                    {briefConfigured
                      ? "Pas encore de brief aujourd'hui."
                      : "Le passage du matin n'est pas encore branché."}
                  </p>
                  <p className="mt-1 text-[12px] leading-snug text-navy-500">
                    {briefConfigured
                      ? isAdmin
                        ? "Il s'écrit à 7h. Tu peux le lancer maintenant depuis Admin › À savoir sur Jarvis."
                        : "Il s'écrit à 7h."
                      : "Il manque la clé API Anthropic. En attendant, voici les messages proposés par les règles de l'app."}
                  </p>
                </div>
              )}

              <div>
                <p className="mb-2 px-1 text-[10.5px] font-bold uppercase tracking-[0.12em] text-navy-400">
                  Parler à Jarvis
                </p>
                <JarvisChat
                  groupId={group && group.id !== NO_GROUP_ID ? group.id : null}
                  configured={briefConfigured}
                />
              </div>

              <div>
                <p className="mb-2 px-1 text-[10.5px] font-bold uppercase tracking-[0.12em] text-navy-400">
                  Recommandations · {recos.length}
                </p>
                {recos.length === 0 ? (
                  <p className="rounded-2xl border border-navy-100 bg-white px-4 py-4 text-[13px] text-navy-400">
                    Rien à proposer : le groupe est à jour.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {recos.map((r) => (
                      <RecoCard key={r.key} reco={r} />
                    ))}
                  </div>
                )}
              </div>

              <div>
                <p className="mb-2 px-1 text-[10.5px] font-bold uppercase tracking-[0.12em] text-navy-400">
                  Aujourd&apos;hui dans le journal · {journalToday.length}
                </p>
                {journalToday.length === 0 ? (
                  <p className="px-1 text-[12.5px] text-navy-400">Rien encore aujourd&apos;hui.</p>
                ) : (
                  <ul className="rounded-2xl border border-navy-100 bg-white px-4 py-1">
                    {journalToday.map((e) => (
                      <li key={e.id} className="flex items-baseline gap-2 border-b border-navy-50 py-2 text-[12.5px] last:border-b-0">
                        <span className="shrink-0 tabular-nums text-navy-300">{e.at}</span>
                        <span className="text-navy-600">
                          <span className={`font-semibold ${e.actorKind === "claude" ? "text-navy-900" : "text-navy-800"}`}>
                            {e.actorName}
                          </span>{" "}
                          {e.summary}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
