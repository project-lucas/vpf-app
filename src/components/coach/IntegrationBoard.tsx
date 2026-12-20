"use client";

import { Fragment, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { CalendarDays, Check, Plus } from "lucide-react";
import { setIntegrationCheck, setIntegrationStart, setKickoffDone } from "@/app/actions/home";
import { OfferCell } from "@/components/coach/HomeCells";
import { PlayerAvatar } from "@/components/coach/PlayerAvatar";
import { weekStartOf } from "@/lib/dates";
import {
  INTEGRATION_EXTRAS,
  INTEGRATION_ITEMS,
  INTEGRATION_LETTERS,
  INTEGRATION_WEEKS,
  autoDone,
  integrationProgress,
  itemDone,
  weekDone,
  type IntegrationItem,
  type IntegrationItemKey,
  type IntegrationManual,
  type IntegrationRow,
  type IntegrationWeek,
} from "@/lib/integration";
import type { HomeRow } from "@/lib/staff-overview";

/**
 * Le parcours d'intégration dans l'accueil : un joueur par ligne, ses cinq
 * étapes (A à E) en ronds reliés, et à côté les habitudes de **la semaine en
 * cours seulement** — un clic sur un rond montre une autre semaine. Tout se
 * valide seul depuis ce que le joueur fait dans l'app ; un clic sur une
 * pastille la tranche à la main, le « + » ajoute une habitude en avance.
 */

/** Ce que le staff vient de cliquer, appliqué tout de suite par-dessus les données. */
type Patch = { manual?: IntegrationManual; added?: boolean; removed?: boolean; count?: number };
type Patches = Record<string, Patch>;
const patchKey = (playerId: string, week: number, item: IntegrationItemKey) => `${playerId}|${week}|${item}`;

function applyPatches(playerId: string, row: IntegrationRow, patches: Patches): IntegrationRow {
  return {
    ...row,
    weeks: row.weeks.map((w, i) => {
      const items: IntegrationItem[] = [];
      const push = (it: IntegrationItem) => {
        const p = patches[patchKey(playerId, i + 1, it.key)];
        if (p?.removed && it.extra) return;
        items.push(p ? { ...it, manual: p.manual !== undefined ? p.manual : it.manual, count: p.count ?? it.count } : it);
      };
      const base = w.items.slice(0, -2);
      const tail = w.items.slice(-2);
      base.forEach(push);
      for (const key of INTEGRATION_EXTRAS) {
        const p = patches[patchKey(playerId, i + 1, key)];
        if (p?.added && !w.items.some((it) => it.key === key)) {
          items.push({ key, need: INTEGRATION_ITEMS[key].need, count: 0, taps: 0, note: null, manual: p.manual ?? null, extra: true });
        }
      }
      tail.forEach(push);
      return { ...w, items };
    }),
  };
}

function useOutside(open: boolean, close: () => void) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  return ref;
}

const dm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

function Chip({
  item,
  phase,
  late,
  disabled,
  onToggle,
}: {
  item: IntegrationItem;
  phase: IntegrationWeek["phase"];
  /** l'étape en cours a débordé sur une semaine de plus */
  late: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  const info = INTEGRATION_ITEMS[item.key];
  const done = itemDone(item);
  const look = done
    ? "bg-success-soft text-success"
    : phase === "current"
      ? late
        ? "bg-danger-soft text-danger"
        : "bg-white text-navy-800 ring-1 ring-inset ring-navy-200"
      : "bg-navy-50 text-navy-300";
  const how =
    item.manual === "done"
      ? "validé à la main"
      : item.manual === "undone"
        ? "invalidé à la main"
        : done
          ? `validé tout seul${item.note ? ` (${item.note})` : ""}`
          : phase === "locked"
            ? "verrouillé tant que la semaine d'avant n'est pas validée"
            : phase === "upcoming"
              ? "démarre lundi"
              : "pas encore fait";
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onToggle}
      title={`${info.label} : ${how}.${item.extra ? " Ajouté pour ce joueur." : ""}\nSe valide seul : ${info.auto}.${disabled ? "" : "\nCliquer pour changer."}`}
      className={`inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 text-[12px] font-semibold transition-[filter] md:h-7 enabled:hover:brightness-95 disabled:cursor-default ${look} ${
        item.extra ? "outline-dashed outline-1 -outline-offset-1 outline-current" : ""
      }`}
    >
      {done && <Check size={11} strokeWidth={3} />}
      {info.short}
      {item.need > 1 && !(done && item.manual === "done") && (
        <span className="tabular-nums opacity-80">
          {Math.min(item.count, item.need)}/{item.need}
        </span>
      )}
      {item.manual && <span aria-hidden="true" className="h-1 w-1 rounded-full bg-current opacity-70" />}
    </button>
  );
}

/** Ce que dit une semaine, en quelques mots. */
function weekStatus(week: IntegrationWeek): { text: string; tone: string } {
  const left = week.items.filter((it) => !itemDone(it)).length;
  if (left === 0) return { text: "validée", tone: "text-success" };
  if (week.phase === "upcoming") return { text: "démarre lundi", tone: "text-navy-400" };
  if (week.phase !== "current") return { text: "pas encore ouverte", tone: "text-navy-400" };
  const late = week.weeksOn - 1;
  if (late > 0) return { text: `${late} semaine${late > 1 ? "s" : ""} de retard`, tone: "text-danger" };
  return { text: `${left} à valider`, tone: "text-navy-500" };
}

/** Les cinq étapes reliées : où en est le joueur, d'un coup d'œil. Un clic montre le détail d'une semaine. */
function Track({ row, shown, onPick }: { row: IntegrationRow; shown: number | null; onPick: (i: number) => void }) {
  return (
    <span className="flex items-center md:inline-flex">
      {INTEGRATION_LETTERS.map((letter, i) => {
        const week = row.start ? row.weeks[i] : undefined;
        const done = !!week && weekDone(week);
        const current = week?.phase === "current";
        const late = current && week.weeksOn > 1;
        const prev = i > 0 && row.start ? row.weeks[i - 1] : undefined;
        const look = done
          ? "bg-success text-white"
          : late
            ? "bg-danger text-white"
            : current
              ? "bg-navy-800 text-white"
              : "bg-navy-50 text-navy-400";
        return (
          <Fragment key={letter}>
            {i > 0 && (
              <span aria-hidden className={`h-0.5 flex-1 md:w-3 md:flex-none ${prev && weekDone(prev) ? "bg-success" : "bg-navy-100"}`} />
            )}
            <button
              type="button"
              disabled={!week}
              aria-pressed={shown === i}
              aria-label={`Semaine ${letter}, ${INTEGRATION_WEEKS[i].title}${week ? ` : ${weekStatus(week).text}` : ""}`}
              title={`Semaine ${letter} · ${INTEGRATION_WEEKS[i].title}${week?.start ? `, depuis le ${dm(week.start)}` : ""}${week ? ` : ${weekStatus(week).text}` : ""}`}
              onClick={() => onPick(i)}
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[12px] font-extrabold transition-shadow enabled:hover:ring-2 enabled:hover:ring-navy-200 enabled:hover:ring-offset-2 disabled:cursor-default md:h-8 md:w-8 ${look} ${
                shown === i && !current ? "ring-2 ring-navy-300 ring-offset-2" : ""
              }`}
            >
              {done ? <Check size={15} strokeWidth={3} /> : letter}
            </button>
          </Fragment>
        );
      })}
    </span>
  );
}

/** Les habitudes d'une semaine : son nom, où elle en est, une pastille par habitude. */
function WeekDetail({
  row,
  shown,
  isAdmin,
  onToggle,
  onExtra,
}: {
  row: IntegrationRow;
  shown: number | null;
  isAdmin: boolean;
  onToggle: (week: number, item: IntegrationItem) => void;
  onExtra: (week: number, key: IntegrationItemKey, add: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useOutside(open, () => setOpen(false));
  if (!row.start) return <span className="text-[12.5px] text-navy-400">En attente de la visio de départ</span>;
  if (shown === null) {
    return integrationProgress(row).finished ? (
      <span className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-success">
        <Check size={15} strokeWidth={3} /> Parcours terminé
      </span>
    ) : (
      <span className="text-[12.5px] text-navy-400">Pas encore commencé</span>
    );
  }
  const week = row.weeks[shown];
  const status = weekStatus(week);
  const late = week.phase === "current" && week.weeksOn > 1;
  const addable = INTEGRATION_EXTRAS.filter((k) => !INTEGRATION_WEEKS[shown].items.includes(k));
  return (
    <span className="group/week block">
      <span className="mb-1.5 flex items-center gap-2 text-[12.5px] leading-tight">
        <span>
          <span className="font-bold text-navy-900">Semaine {INTEGRATION_LETTERS[shown]}</span>
          <span className="text-navy-400"> · {INTEGRATION_WEEKS[shown].title} · </span>
          <span className={`font-semibold ${status.tone}`}>{status.text}</span>
        </span>
        {addable.length > 0 && (
          <span ref={ref} className="relative ml-auto inline-block md:ml-0">
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-label="Ajouter une habitude à ce joueur cette semaine"
              title="Ajouter une habitude à ce joueur cette semaine"
              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border border-dashed border-navy-200 text-navy-400 hover:border-navy-400 hover:text-navy-700 md:h-5 md:w-5 md:rounded-md md:opacity-0 md:focus:opacity-100 md:group-hover/week:opacity-100 ${
                open ? "md:opacity-100" : ""
              }`}
            >
              <Plus size={13} />
            </button>
            {open && (
              <span className="absolute right-0 top-full z-30 mt-1 block w-60 whitespace-normal rounded-xl border border-navy-100 bg-white p-2 text-left shadow-lg md:left-0 md:right-auto">
                <span className="mb-1 block px-1 text-[10px] font-bold uppercase tracking-[0.1em] text-navy-400">
                  En plus, semaine {INTEGRATION_LETTERS[shown]}
                </span>
                {addable.map((k) => {
                  const on = week.items.some((it) => it.key === k);
                  return (
                    <button
                      key={k}
                      type="button"
                      role="switch"
                      aria-checked={on}
                      onClick={() => onExtra(shown + 1, k, !on)}
                      className="flex w-full items-center gap-2 rounded-lg px-1.5 py-1.5 text-left text-[12.5px] font-semibold text-navy-800 hover:bg-navy-50"
                    >
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          on ? "border-navy-800 bg-navy-800 text-white" : "border-navy-200"
                        }`}
                      >
                        {on && <Check size={11} strokeWidth={3} />}
                      </span>
                      {INTEGRATION_ITEMS[k].label}
                    </button>
                  );
                })}
              </span>
            )}
          </span>
        )}
      </span>
      <span className="flex flex-wrap gap-1.5">
        {week.items.map((it) => (
          <Chip
            key={it.key}
            item={it}
            phase={week.phase}
            late={late}
            disabled={it.key === "visio" && !isAdmin}
            onToggle={() => onToggle(shown + 1, it)}
          />
        ))}
      </span>
    </span>
  );
}

/** La semaine détaillée d'un joueur : celle en cours, sauf si on en a cliqué une autre. */
function useShownWeek(row: IntegrationRow): [number | null, (i: number) => void] {
  const [picked, setPicked] = useState<number | null>(null);
  const p = integrationProgress(row);
  const own = row.start && p.currentIndex >= 0 ? p.currentIndex : null;
  const shown = row.start ? (picked ?? own) : null;
  return [shown, (i) => setPicked(i === shown ? null : i)];
}

/** Le lundi de la semaine A : un clic pour le fixer, le décaler ou lancer le parcours. */
function StartCell({ playerId, row }: { playerId: string; row: IntegrationRow }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(row.start ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const ref = useOutside(open, () => setOpen(false));
  const save = (start: string | null) => {
    setError(null);
    startTransition(async () => {
      const r = await setIntegrationStart(playerId, start);
      if (r.ok) setOpen(false);
      else setError(r.error);
    });
  };
  return (
    <span ref={ref} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        title={row.start ? "Lundi de la semaine A : cliquer pour le changer" : "Fixer la semaine A à la main (sinon elle démarre quand la visio est cochée)"}
        className={`inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-md px-1.5 text-[11.5px] font-bold hover:bg-navy-100/70 ${
          row.start ? "tabular-nums text-navy-700" : "text-navy-400 ring-1 ring-inset ring-navy-200"
        }`}
      >
        <CalendarDays size={12} />
        {row.start ? dm(row.start) : "Lancer"}
      </button>
      {open && (
        <span className="absolute right-0 top-full z-30 mt-1 block w-60 whitespace-normal rounded-xl border border-navy-100 bg-white p-3 text-left shadow-lg">
          <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.1em] text-navy-400">
            Début de la semaine A
          </span>
          <input
            type="date"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="w-full rounded-lg border border-navy-200 px-2 py-1.5 text-[13px] text-navy-900"
          />
          <span className="mt-1 block text-[11px] leading-snug text-navy-400">
            La semaine démarre le lundi : la date choisie est ramenée à son lundi.
          </span>
          {error && <span className="mt-1 block text-[11.5px] font-semibold text-danger">{error}</span>}
          <span className="mt-2 flex items-center gap-2">
            <button
              type="button"
              disabled={isPending || !value}
              onClick={() => save(weekStartOf(value))}
              className="inline-flex min-h-8 items-center rounded-full bg-navy-800 px-3 text-[11.5px] font-bold text-white hover:bg-navy-700 disabled:opacity-60"
            >
              {isPending ? "…" : "Enregistrer"}
            </button>
            {row.startManual && (
              <button
                type="button"
                disabled={isPending}
                onClick={() => save(null)}
                className="inline-flex min-h-8 items-center rounded-full bg-navy-50 px-3 text-[11.5px] font-bold text-navy-700 hover:bg-navy-100"
              >
                Date de la visio
              </button>
            )}
          </span>
        </span>
      )}
    </span>
  );
}

interface LineProps {
  player: HomeRow;
  row: IntegrationRow;
  isAdmin: boolean;
  onToggle: (week: number, item: IntegrationItem) => void;
  onExtra: (week: number, key: IntegrationItemKey, add: boolean) => void;
}

/** Une ligne du tableau (ordinateur). */
function TableLine({ player: r, row, isAdmin, onToggle, onExtra }: LineProps) {
  const [shown, pick] = useShownWeek(row);
  const cell = "border-b border-navy-50 px-4 py-3.5 group-last:border-b-0 group-hover:bg-cream/50";
  return (
    <tr className="group">
      <td className={`${cell} whitespace-nowrap`}>
        <span className="flex items-center gap-3">
          <Link href={`/coach/joueurs/${r.id}`} className="inline-flex items-center gap-2.5 hover:underline">
            <PlayerAvatar firstName={r.firstName} lastName={r.lastName} size="sm" alert={r.unread} />
            <span className="text-[13.5px] font-bold text-navy-900">
              {r.firstName} {r.lastName}
            </span>
          </Link>
          <OfferCell playerId={r.id} offer={r.offer} upsells={r.upsells} />
        </span>
      </td>
      <td className={`${cell} whitespace-nowrap`}>
        <Track row={row} shown={shown} onPick={pick} />
      </td>
      <td className={`${cell} w-full`}>
        <WeekDetail row={row} shown={shown} isAdmin={isAdmin} onToggle={onToggle} onExtra={onExtra} />
      </td>
      <td className={`${cell} whitespace-nowrap text-right`}>
        <StartCell playerId={r.id} row={row} />
      </td>
    </tr>
  );
}

/** La carte d'un joueur (téléphone). */
function PhoneCard({ player: r, row, isAdmin, onToggle, onExtra }: LineProps) {
  const [shown, pick] = useShownWeek(row);
  return (
    <div className="rounded-2xl border border-navy-100 bg-white px-3.5 py-3">
      <div className="flex items-center gap-2.5">
        <PlayerAvatar firstName={r.firstName} lastName={r.lastName} alert={r.unread} />
        <Link href={`/coach/joueurs/${r.id}`} className="min-w-0 flex-1 truncate text-sm font-bold text-navy-900">
          {r.firstName} {r.lastName}
        </Link>
        <OfferCell playerId={r.id} offer={r.offer} upsells={r.upsells} />
        <StartCell playerId={r.id} row={row} />
      </div>
      <div className="mt-3">
        <Track row={row} shown={shown} onPick={pick} />
      </div>
      <div className="mt-3">
        <WeekDetail row={row} shown={shown} isAdmin={isAdmin} onToggle={onToggle} onExtra={onExtra} />
      </div>
    </div>
  );
}

/** En retard d'abord, puis en cours, terminés, hors parcours. */
function order(row: IntegrationRow | undefined): number {
  if (!row?.start) return 4;
  const p = integrationProgress(row);
  if (p.finished) return 3;
  return p.late > 0 ? 0 : p.waiting ? 2 : 1;
}

export function IntegrationBoard({
  rows,
  integration,
  isAdmin,
}: {
  rows: HomeRow[];
  integration: Record<string, IntegrationRow>;
  isAdmin: boolean;
}) {
  const [patches, setPatches] = useState<Patches>({});
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const EMPTY: IntegrationRow = { start: null, startManual: false, weeks: [] };

  const patch = (key: string, next: Patch | null, run: () => Promise<{ ok: boolean; error?: string }>) => {
    const before = patches[key];
    setError(null);
    setPatches((p) => {
      const copy = { ...p };
      if (next) copy[key] = next;
      else delete copy[key];
      return copy;
    });
    startTransition(async () => {
      const r = await run();
      if (!r.ok) {
        setError(r.error ?? "Enregistrement impossible.");
        setPatches((p) => {
          const copy = { ...p };
          if (before) copy[key] = before;
          else delete copy[key];
          return copy;
        });
      }
    });
  };

  const toggle = (playerId: string, week: number, item: IntegrationItem) => {
    const key = patchKey(playerId, week, item.key);
    const want = !itemDone(item);
    if (item.key === "visio") {
      // une seule vérité pour la visio : la case « Visio départ » du tableau de suivi
      patch(key, { ...patches[key], manual: null, count: want ? 1 : 0 }, () => setKickoffDone(playerId, want));
      return;
    }
    const manual: IntegrationManual = want === autoDone(item) ? null : want ? "done" : "undone";
    patch(key, { ...patches[key], manual }, () =>
      setIntegrationCheck(playerId, week, item.key, manual ?? (item.extra ? "auto" : "clear"))
    );
  };

  const extra = (playerId: string, week: number, item: IntegrationItemKey, add: boolean) => {
    const key = patchKey(playerId, week, item);
    patch(key, add ? { added: true, manual: null } : { removed: true }, () =>
      setIntegrationCheck(playerId, week, item, add ? "auto" : "clear")
    );
  };

  const sorted = [...rows].sort(
    (a, b) =>
      order(integration[a.id]) - order(integration[b.id]) ||
      `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`, "fr")
  );
  const view = (r: HomeRow) => applyPatches(r.id, integration[r.id] ?? EMPTY, patches);

  const line = (r: HomeRow): LineProps => ({
    player: r,
    row: view(r),
    isAdmin,
    onToggle: (week, item) => toggle(r.id, week, item),
    onExtra: (week, key, add) => extra(r.id, week, key, add),
  });

  const legend = (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 pt-3 text-[11.5px] text-navy-400">
      {[
        ["bg-success", "validé"],
        ["bg-navy-800", "semaine en cours"],
        ["bg-danger", "en retard"],
        ["bg-navy-100", "pas encore ouverte"],
      ].map(([dot, label]) => (
        <span key={label} className="inline-flex items-center gap-1.5">
          <span aria-hidden className={`h-2 w-2 rounded-full ${dot}`} />
          {label}
        </span>
      ))}
      <span>Clique une lettre pour voir sa semaine, une pastille pour la valider à la main.</span>
    </p>
  );

  return (
    <>
      {error && (
        <p className="mb-3 rounded-xl bg-danger-soft px-4 py-2 text-[12.5px] font-semibold text-danger">{error}</p>
      )}

      {/* ---- le tableau (ordinateur) : tout tient en largeur, rien à faire défiler ---- */}
      <div className="shadow-soft hidden rounded-[20px] bg-white md:block">
        <table className="w-full border-separate border-spacing-0 text-[12.5px]">
          <thead>
            <tr>
              {["Joueur", "Parcours", "Semaine en cours", "Départ"].map((h, i) => (
                <th
                  key={h}
                  scope="col"
                  className={`whitespace-nowrap border-b border-navy-100 px-4 py-3 text-[10.5px] font-bold uppercase tracking-[0.1em] text-navy-400 ${
                    i === 3 ? "text-right" : "text-left"
                  }`}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-sm text-navy-400">
                  Aucun joueur.
                </td>
              </tr>
            )}
            {sorted.map((r) => (
              <TableLine key={r.id} {...line(r)} />
            ))}
          </tbody>
        </table>
      </div>

      {/* ---- la liste (téléphone) ---- */}
      <div className="space-y-2 md:hidden">
        {sorted.length === 0 && (
          <p className="rounded-2xl border border-navy-100 bg-white px-4 py-6 text-center text-sm text-navy-400">
            Aucun joueur.
          </p>
        )}
        {sorted.map((r) => (
          <PhoneCard key={r.id} {...line(r)} />
        ))}
      </div>
      {sorted.length > 0 && legend}
    </>
  );
}
