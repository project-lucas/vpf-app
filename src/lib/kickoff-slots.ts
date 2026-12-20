import { addDays, isoWeekdayOf, parisNow, parisToDate, timeToMinutes } from "./dates";
import type { BusySlot } from "./agenda";

/**
 * La visio de départ, côté règles : quel créneau retenir dans ce que propose
 * la famille, et les textes qui lui sont envoyés. Rien ici ne touche à la base
 * ni au modèle (cf. `kickoff.ts`).
 *
 * Les textes sont FIXES : Jarvis comprend la réponse, il n'écrit pas ce qui
 * part tout seul vers un joueur mineur.
 */

/** Durée de la visio, et donc du créneau demandé. */
export const KICKOFF_MINUTES = 60;
/** On ne cale jamais une visio qui commence dans moins d'une heure. */
const NOTICE_MINUTES = 60;
/**
 * Les heures de visio de Lucas (07/12/2026) : elle commence au plus tôt à 15h
 * et finit au plus tard à 19h (heure de Paris), jamais le dimanche. Changer
 * ces bornes = changer aussi `KICKOFF_HOURS_FR`, lu par la famille.
 */
const DAY_START = 15 * 60;
const DAY_END = 19 * 60;
const CLOSED_WEEKDAY = 7;
const KICKOFF_HOURS_FR = "entre 15h et 19h, du lundi au samedi";
/** On ne cale pas à plus d'un mois. */
export const KICKOFF_MAX_DAYS = 30;
const STEP_MINUTES = 30;

/** Une disponibilité lue dans un message : une heure précise (`to` null) ou une plage. */
export interface AskedWindow {
  /** AAAA-MM-JJ */
  date: string;
  /** HH:MM */
  from: string;
  to: string | null;
}

export type SlotChoice =
  | { kind: "ok"; start: Date }
  /** créneau recevable mais déjà pris dans l'agenda : ce qui est libre autour */
  | { kind: "busy"; asked: Date; alternatives: Date[] }
  | { kind: "short" | "soon" | "hours" | "far" };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Ne garde que des disponibilités bien formées (le modèle peut se tromper). */
export function cleanWindows(windows: AskedWindow[]): AskedWindow[] {
  return windows
    .filter((w) => DATE_RE.test(w.date) && addDays(w.date, 0) === w.date && TIME_RE.test(w.from))
    .map((w) => ({ ...w, to: w.to && TIME_RE.test(w.to) ? w.to : null }))
    .slice(0, 6);
}

function overlaps(start: number, busy: BusySlot[]): boolean {
  const end = start + KICKOFF_MINUTES * 60_000;
  return busy.some((b) => b.start < end && b.end > start);
}

/** Pourquoi une heure de début ne convient pas, hors agenda ; null = elle convient. */
function refusal(date: string, minutes: number, now: Date): "soon" | "hours" | "far" | null {
  const start = parisToDate(date, toTime(minutes)).getTime();
  if (start < now.getTime() + NOTICE_MINUTES * 60_000) return "soon";
  if (date > addDays(parisNow(now).date, KICKOFF_MAX_DAYS)) return "far";
  if (isoWeekdayOf(date) === CLOSED_WEEKDAY) return "hours";
  if (minutes < DAY_START || minutes + KICKOFF_MINUTES > DAY_END) return "hours";
  return null;
}

function toTime(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/** Les heures de début qu'ouvre une disponibilité, dans l'ordre. */
function startsOf(w: AskedWindow): number[] {
  const from = timeToMinutes(w.from);
  if (!w.to) return [from];
  const last = timeToMinutes(w.to) - KICKOFF_MINUTES;
  const out: number[] = [];
  for (let m = from; m <= last; m += STEP_MINUTES) out.push(m);
  return out;
}

/** Deux heures libres le même jour, au plus près de l'heure demandée. */
function alternativesFor(date: string, wanted: number, busy: BusySlot[], now: Date): Date[] {
  const free: number[] = [];
  for (let m = DAY_START; m + KICKOFF_MINUTES <= DAY_END; m += STEP_MINUTES) {
    if (refusal(date, m, now)) continue;
    if (!overlaps(parisToDate(date, toTime(m)).getTime(), busy)) free.push(m);
  }
  const nearest = (list: number[]) =>
    list.length === 0 ? [] : [list.reduce((a, b) => (Math.abs(b - wanted) < Math.abs(a - wanted) ? b : a))];
  return [...nearest(free.filter((m) => m < wanted)), ...nearest(free.filter((m) => m > wanted))].map((m) =>
    parisToDate(date, toTime(m))
  );
}

/**
 * Le premier créneau d'une heure qui convient, dans l'ordre de ce que la
 * famille propose. Sinon, ce qui bloque : un créneau pris dans l'agenda passe
 * devant les autres raisons (c'est celle qui se négocie).
 */
export function chooseSlot(windows: AskedWindow[], busy: BusySlot[], now: Date): SlotChoice {
  let taken: { date: string; minutes: number } | null = null;
  let reason: "short" | "soon" | "hours" | "far" | null = null;
  for (const w of windows) {
    const starts = startsOf(w);
    if (starts.length === 0) reason ??= "short";
    for (const m of starts) {
      const no = refusal(w.date, m, now);
      if (no) {
        reason ??= no;
        continue;
      }
      const start = parisToDate(w.date, toTime(m));
      if (!overlaps(start.getTime(), busy)) return { kind: "ok", start };
      taken ??= { date: w.date, minutes: m };
    }
  }
  if (taken) {
    return {
      kind: "busy",
      asked: parisToDate(taken.date, toTime(taken.minutes)),
      alternatives: alternativesFor(taken.date, taken.minutes, busy, now),
    };
  }
  return { kind: reason ?? "short" };
}

/** La période d'agenda à lire pour juger ces disponibilités (jours entiers). */
export function agendaRange(windows: AskedWindow[]): { from: Date; to: Date } | null {
  if (windows.length === 0) return null;
  const dates = windows.map((w) => w.date).sort();
  return { from: parisToDate(dates[0], "00:00"), to: parisToDate(addDays(dates[dates.length - 1], 1), "00:00") };
}

// ---------------------------------------------------------------------------
// Dates en toutes lettres
// ---------------------------------------------------------------------------

const WEEKDAYS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];

function hourFr(minutes: number): string {
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)}h${rest ? String(rest).padStart(2, "0") : ""}`;
}

/** « jeudi 10 décembre à 18h » (heure de Paris). */
export function formatSlotFr(start: Date): string {
  const p = parisNow(start);
  const [y, m, d] = p.date.split("-").map(Number);
  const day = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, d))
  );
  return `${WEEKDAYS[p.isoWeekday - 1]} ${day} à ${hourFr(p.minutesOfDay)}`;
}

/** « jeu. 10/12 · 18h » : la version courte du tableau. */
export function formatSlotShortFr(iso: string): string {
  const p = parisNow(new Date(iso));
  const [, m, d] = p.date.split("-");
  return `${WEEKDAYS[p.isoWeekday - 1].slice(0, 3)}. ${Number(d)}/${m} · ${hourFr(p.minutesOfDay)}`;
}

/** Le calendrier donné au modèle : il ne compte pas les jours lui-même. */
export function calendarLines(today: string, days = KICKOFF_MAX_DAYS): string {
  return Array.from({ length: days + 1 }, (_, i) => {
    const date = addDays(today, i);
    return `${WEEKDAYS[isoWeekdayOf(date) - 1]} ${date}${i === 0 ? " (aujourd'hui)" : i === 1 ? " (demain)" : ""}`;
  }).join("\n");
}

// ---------------------------------------------------------------------------
// Ce qui est envoyé à la famille
// ---------------------------------------------------------------------------

export type Missing = "jour" | "heure" | "jour_et_heure";

/** Le message d'accueil : il part dès que le joueur a terminé son inscription. */
export function askText(firstName: string): string {
  const name = firstName.trim();
  return `Bonjour${name ? ` ${name}` : ""}, ta formation d'athlète démarre ! Propose-moi quand tu es disponible pour planifier notre visio de départ. Il faudrait que tu me donnes un créneau (jour et heure) où tu as au moins 1 heure de disponible, ${KICKOFF_HOURS_FR}.`;
}

/** Les réponses, au joueur (« tu ») ou à un parent (« vous »). */
export function replyTexts(toParent: boolean, firstName: string) {
  const name = firstName.trim() || "votre enfant";
  const visio = toParent ? `la visio de départ de ${name}` : "notre visio de départ";
  const propose = toParent ? "Proposez-moi" : "Propose-moi";
  return {
    confirmed: (start: Date) =>
      `C'est noté : ${visio} est calée ${formatSlotFr(start)}. ${
        toParent ? "Prévoyez bien 1 heure. En cas d'empêchement, dites-le-moi ici." : "Prévois bien 1 heure. Si tu as un empêchement, dis-le-moi ici."
      }`,
    moved: (start: Date) => `C'est changé : ${visio} est déplacée au ${formatSlotFr(start)}.`,
    cancelled: (start: Date) =>
      `Pas de souci, j'annule la visio prévue ${formatSlotFr(start)}. ${propose} un autre créneau d'au moins 1 heure.`,
    missing: (what: Missing) =>
      what === "heure"
        ? `Ça marche ! À quelle heure ${toParent ? "êtes-vous disponibles" : "es-tu disponible"} entre 15h et 19h, avec au moins 1 heure devant ${toParent ? "vous" : "toi"} ?`
        : what === "jour"
          ? `Ça marche ! Quel jour ?`
          : `${toParent ? "Donnez-moi" : "Donne-moi"} un jour et une heure, ${KICKOFF_HOURS_FR}, avec au moins 1 heure de disponible. Par exemple : mercredi à 15h.`,
    busy: (asked: Date, alternatives: Date[]) =>
      `J'ai déjà un rendez-vous ${formatSlotFr(asked)}. ${
        alternatives.length > 0
          ? `Je peux ${alternatives.map(formatSlotFr).join(" ou ")}. Sinon, ${toParent ? "proposez-moi" : "propose-moi"} un autre créneau.`
          : `${propose} un autre créneau d'au moins 1 heure.`
      }`,
    refused: (why: "short" | "soon" | "hours" | "far") =>
      ({
        short: `Il nous faut au moins 1 heure pour cette visio. ${toParent ? "Avez-vous" : "As-tu"} un créneau un peu plus long ?`,
        soon: `Ce créneau est trop proche ou déjà passé. ${propose} un autre moment.`,
        hours: `Je fais les visios ${KICKOFF_HOURS_FR}. ${toParent ? "Avez-vous" : "As-tu"} 1 heure de disponible à ce moment-là ?`,
        far: `C'est un peu loin. ${toParent ? "Avez-vous" : "As-tu"} un créneau dans les prochaines semaines ?`,
      })[why],
  };
}
