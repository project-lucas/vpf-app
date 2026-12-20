import { addDays, currentWeekStart } from "@/lib/dates";
import { EVENT_TYPE_LABELS, EVENT_TYPES } from "@/lib/constants";
import { XP_VALUES } from "@/lib/gamification";
import { AXE, AXE_EVENEMENT, illuEvenement } from "./axes";
import type { Actes, EtatJeu } from "./etat";

// Les chiffres de l'onglet Stats, dérivés des mêmes actes que le jeu.

export interface SemaineXp {
  lundi: string;
  xp: number;
}

/** XP gagnée semaine par semaine (sept semaines : la fenêtre lue par le jeu). */
export function xpParSemaine(a: Actes, etat: EtatJeu): SemaineXp[] {
  const courant = currentWeekStart();
  const semaines = Array.from({ length: 7 }, (_, i) => ({
    lundi: addDays(courant, (i - 6) * 7),
    xp: 0,
  }));
  const ajouter = (date: string, xp: number) => {
    const s = [...semaines].reverse().find((w) => date >= w.lundi);
    if (s && date <= addDays(s.lundi, 6)) s.xp += xp;
  };
  for (const p of a.pointages) {
    if (p.status === "done") ajouter(addDays(p.week_start, p.weekday - 1), XP_VALUES.eventDone);
  }
  for (const s of a.seances) ajouter(s.date, XP_VALUES.sessionDone);
  for (const m of a.matchs) ajouter(m.match_date, XP_VALUES.match);
  for (const h of a.hygiene) ajouter(h.log_date, XP_VALUES.hygiene);
  for (const lundi of a.bilans) ajouter(lundi, XP_VALUES.bilan);
  for (const r of a.recompenses) ajouter(r.ref, r.xp);
  for (const c of etat.challenges) if (c.meilleurLe) ajouter(c.meilleurLe, c.xp);
  return semaines;
}

export interface SuiviActivite {
  cle: string;
  label: string;
  illu: string;
  couleur: string;
  /** jours où l'activité a été pointée « fait » (dédupliqués) */
  jours: string[];
}

/** Chaque activité pointée au moins une fois, la plus tenue d'abord. */
export function suiviActivites(a: Actes): SuiviActivite[] {
  const suivi = new Map<string, SuiviActivite & { set: Set<string> }>();
  for (const p of a.pointages) {
    if (p.status !== "done") continue;
    const perso = p.event_type === "autre" && p.custom_name;
    if (p.event_type === "autre" && !perso) continue;
    const cle = perso ? `perso-${p.custom_name}` : p.event_type;
    let s = suivi.get(cle);
    if (!s) {
      s = {
        cle,
        label: perso ? p.custom_name : (EVENT_TYPE_LABELS[p.event_type] ?? p.event_type),
        illu: illuEvenement(p),
        couleur: AXE[AXE_EVENEMENT[p.event_type] ?? "mental"].couleur,
        jours: [],
        set: new Set(),
      };
      suivi.set(cle, s);
    }
    s.set.add(addDays(p.week_start, p.weekday - 1));
  }
  const rang = (cle: string) => {
    const i = (EVENT_TYPES as readonly string[]).indexOf(cle);
    return i === -1 ? EVENT_TYPES.length : i;
  };
  return [...suivi.values()]
    .map(({ set, ...s }) => ({ ...s, jours: [...set].sort() }))
    .sort((x, y) => y.jours.length - x.jours.length || rang(x.cle) - rang(y.cle));
}

/** Discipline de la semaine en cours : pointages faits sur événements prévus. */
export function semaineEnCours(a: Actes): { faits: number; prevus: number; avant: number | null } {
  const lundi = currentWeekStart();
  const prevus = a.planning.length;
  const faits = a.pointages.filter((p) => p.week_start === lundi && p.status === "done").length;
  const passee = a.semaines.find((s) => s.week_start === addDays(lundi, -7));
  return {
    faits: Math.min(prevus, faits),
    prevus,
    avant:
      passee && passee.planned_count > 0
        ? Math.min(100, Math.round((passee.done_count / passee.planned_count) * 100))
        : null,
  };
}

