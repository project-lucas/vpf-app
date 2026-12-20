import { addDays } from "@/lib/dates";
import { EVENT_TYPE_LABELS, EVENT_TYPES } from "@/lib/constants";
import { AXE, AXE_EVENEMENT, illuEvenement } from "./axes";
import type { Actes } from "./etat";

// Les chiffres de l'onglet Stats, dérivés des mêmes actes que le jeu.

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
