import { CHANNEL_NAMES, type ChannelKind } from "@/lib/channels";
import type { ConversationChannel } from "@/lib/types";

/** Les fils : une illustration (la même pour le joueur, le staff et les parents) et, côté joueur, des mots qui lui parlent. */
export const FIL_JOUEUR: Record<ChannelKind, { illu: string; sous: string }> = {
  global: { illu: "equipe", sous: "Toi, tes parents et tout le staff" },
  referent: { illu: "referent", sous: "Ton référent : école et mental" },
  technique: { illu: "technique", sous: "Ton coach technique" },
  physique: { illu: "physique", sous: "Ton coach physique" },
  parents: { illu: "parents", sous: "Les parents et le staff" },
  legacy: { illu: "parchemin", sous: "Archive, en lecture seule" },
};

/** « Technique · Karim » → le nom du fil, et celui de la personne à part. */
export function nomDuFil(c: Pick<ConversationChannel, "kind" | "label">): { nom: string; qui: string | null } {
  const [, qui] = c.label.split(" · ");
  return { nom: CHANNEL_NAMES[c.kind], qui: qui ?? null };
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
