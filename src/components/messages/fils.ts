import { CHANNEL_NAMES, type ChannelKind } from "@/lib/channels";
import type { ConversationChannel } from "@/lib/types";

type Fil = Pick<ConversationChannel, "kind" | "label" | "prepa">;

/** L'illustration de chaque fil, la même pour le joueur, le staff et les parents. */
const ILLU: Record<ChannelKind, string> = {
  global: "equipe",
  referent: "fil-referent",
  technique: "technique",
  physique: "physique",
  parents: "parents",
  legacy: "parchemin",
};
export const illuDuFil = (f: Pick<ConversationChannel, "kind" | "prepa">): string =>
  f.prepa ? "fil-prepa" : ILLU[f.kind];

/** À quoi sert ce fil, dit au joueur. */
const SOUS: Record<ChannelKind, string> = {
  global: "toi, tes parents et tout le staff",
  referent: "école, mental, tout ce qui te concerne",
  technique: "tes séances basket",
  physique: "ta prépa physique",
  parents: "les parents et le staff",
  legacy: "archive, en lecture seule",
};
export const sousDuFil = (f: Fil): string => (f.prepa ? "tes séances" : SOUS[f.kind]);

/**
 * Côté joueur, une discussion porte le prénom de la personne, et son rôle à
 * côté : « Lucas », « Référent ». Le fil commun s'appelle « Équipe ».
 */
export function nomDuFil(f: Fil): { nom: string; role: string | null } {
  if (f.kind === "global") return { nom: "Équipe", role: null };
  const [role, qui] = f.label.split(" · ");
  return qui ? { nom: qui, role } : { nom: CHANNEL_NAMES[f.kind], role: null };
}

/** « 14:32 » aujourd'hui, « Hier », sinon « 13/10 » (heure de Paris). */
export function heureListe(iso: string): string {
  const jour = (d: Date) => d.toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" });
  const d = new Date(iso);
  if (jour(d) === jour(new Date())) {
    return d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
  }
  if (jour(d) === jour(new Date(Date.now() - 86_400_000))) return "Hier";
  return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", timeZone: "Europe/Paris" });
}
