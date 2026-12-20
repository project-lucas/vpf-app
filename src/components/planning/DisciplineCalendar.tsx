"use client";

import { useState } from "react";
import { ChevronLeftIcon } from "@/components/icons";
import { Illu } from "@/components/jeu/Illu";
import { WEEKDAY_LABELS_SHORT } from "@/lib/constants";
import { isoWeekdayOf } from "@/lib/dates";
import { EditorialTabs } from "@/components/editorial/EditorialTabs";
import { Modal } from "@/components/ui/Modal";

/** Issue d'une journée pointée : tout fait / en partie / rien de fait. */
export type DayOutcome = "complete" | "partial" | "missed";

const MONTHS_FR = [
  "janvier", "février", "mars", "avril", "mai", "juin",
  "juillet", "août", "septembre", "octobre", "novembre", "décembre",
];
const MONTHS_SHORT = ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Aoû", "Sep", "Oct", "Nov", "Déc"];

const pad = (n: number) => String(n).padStart(2, "0");
const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const s = (n: number) => (n > 1 ? "s" : "");

// Mêmes couleurs que les jours du planning : navy et or quand tout est fait.
const COULEUR: Record<DayOutcome, string> = {
  complete: "bg-ink text-warm",
  partial: "bg-ink/20 text-ink",
  missed: "border-2 border-bord text-meta",
};
const PASTILLE: Record<DayOutcome, string> = {
  complete: "bg-ink",
  partial: "bg-ink/25",
  missed: "bg-hair",
};

/**
 * L'historique des journées : le calendrier du mois, navigable, et l'année en
 * un coup d'œil.
 */
export function DisciplineCalendar({
  history,
  today,
}: {
  history: Record<string, DayOutcome>;
  today: string;
}) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<"mois" | "annee">("mois");
  const [todayY, todayM] = today.split("-").map(Number);
  const [cursor, setCursor] = useState({ y: todayY, m: todayM });

  const atCurrentMonth = cursor.y === todayY && cursor.m === todayM;
  const prefixe = view === "mois" ? `${cursor.y}-${pad(cursor.m)}-` : `${todayY}-`;
  const completes = Object.entries(history).filter(
    ([date, o]) => date.startsWith(prefixe) && o === "complete"
  ).length;

  const monthDates = Array.from({ length: daysInMonth(cursor.y, cursor.m) }, (_, i) => ({
    date: `${cursor.y}-${pad(cursor.m)}-${pad(i + 1)}`,
    day: i + 1,
  }));
  const leadingBlanks = isoWeekdayOf(`${cursor.y}-${pad(cursor.m)}-01`) - 1;

  function shiftMonth(delta: number) {
    setCursor((c) => {
      const m = c.m + delta;
      return m < 1 ? { y: c.y - 1, m: 12 } : m > 12 ? { y: c.y + 1, m: 1 } : { y: c.y, m };
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Voir l'historique de mes journées"
        className="flex h-11 w-11 items-center justify-center rounded-full text-meta transition-colors active:bg-tan"
      >
        <Illu nom="planning" taille={32} priority />
      </button>

      <Modal open={open} onClose={() => setOpen(false)} title="Mes journées" variant="retro">
        <EditorialTabs
          active={view}
          onChange={(k) => setView(k as "mois" | "annee")}
          tabs={[
            { key: "mois", label: "Mois" },
            { key: "annee", label: "Année" },
          ]}
        />

        <p className="mt-4 flex items-baseline gap-2">
          <span className="ed-value text-[44px] text-ink">{completes}</span>
          <span className="text-[14px] text-meta">
            journée{s(completes)} complète{s(completes)} {view === "mois" ? "ce mois-là" : `en ${todayY}`}
          </span>
        </p>

        {view === "mois" ? (
          <div className="mt-2">
            <div className="mb-1 flex items-center justify-between">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Mois précédent"
                className="-ml-2.5 flex h-11 w-11 items-center justify-center rounded-full text-ink active:bg-tan"
              >
                <ChevronLeftIcon size={20} />
              </button>
              <p className="ed-value text-[19px] text-ink">
                {MONTHS_FR[cursor.m - 1]} {cursor.y}
              </p>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Mois suivant"
                disabled={atCurrentMonth}
                className="-mr-2.5 flex h-11 w-11 items-center justify-center rounded-full text-ink active:bg-tan disabled:opacity-0"
              >
                <ChevronLeftIcon size={20} className="rotate-180" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {WEEKDAY_LABELS_SHORT.map((l) => (
                <span key={l} className="text-center text-[13px] font-semibold text-meta">
                  {l[0]}
                </span>
              ))}
              {Array.from({ length: leadingBlanks }, (_, i) => (
                <span key={`blank-${i}`} />
              ))}
              {monthDates.map((d) => {
                const o = d.date <= today ? history[d.date] : undefined;
                return (
                  <span
                    key={d.date}
                    className={`ed-value flex h-9 items-center justify-center rounded-[10px] text-[16px] ${
                      o ? COULEUR[o] : d.date > today ? "text-muted/60" : "text-meta"
                    } ${d.date === today ? "outline outline-2 outline-offset-1 outline-orange" : ""}`}
                  >
                    {d.day}
                  </span>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="mt-3 space-y-1.5">
            {MONTHS_SHORT.map((label, mi) => (
              <div key={label} className="flex items-center gap-2">
                <span className="w-8 shrink-0 text-[13px] text-meta">{label}</span>
                {/* 31 colonnes fixes pour aligner les jours d'un mois à l'autre */}
                <div className="grid flex-1 grid-cols-[repeat(31,minmax(0,1fr))] gap-[2px]">
                  {Array.from({ length: daysInMonth(todayY, mi + 1) }, (_, di) => {
                    const date = `${todayY}-${pad(mi + 1)}-${pad(di + 1)}`;
                    const o = date <= today ? history[date] : undefined;
                    return (
                      <span
                        key={date}
                        className={`aspect-square w-full rounded-[2px] ${o ? PASTILLE[o] : "bg-ink/5"}`}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-[13px] text-meta">
          {(
            [
              ["complete", "Complète"],
              ["partial", "En partie"],
              ["missed", "Manquée"],
            ] as const
          ).map(([cle, label]) => (
            <span key={cle} className="inline-flex items-center gap-1.5">
              <i aria-hidden className={`block h-3 w-3 rounded-[4px] ${PASTILLE[cle]}`} /> {label}
            </span>
          ))}
        </div>
      </Modal>
    </>
  );
}
