import { createClient, getCachedUser } from "@/lib/supabase/server";
import { getConversationMessages, getMyAnnouncements } from "@/app/actions/messages";
import { getConversationChannels } from "@/lib/conversations";
import { Messagerie } from "./Messagerie";

/** Côté joueur : le référent en premier, puis son préparateur, puis l'équipe. */
const RANG = { referent: 0, technique: 1, physique: 2, global: 3, parents: 4, legacy: 5 } as const;

/**
 * L'onglet Messages, ouvert sur une discussion : celle demandée par le lien
 * d'une notification, sinon celle du référent.
 */
export async function PageMessages({ canal }: { canal?: string }) {
  const user = await getCachedUser();
  if (!user) return null;
  const supabase = await createClient();
  const [fils, { announcements, unreadIds }] = await Promise.all([
    getConversationChannels(supabase, { playerId: user.id, viewerId: user.id, viewer: "player" }),
    getMyAnnouncements(),
  ]);
  // une archive demandée reste ouvrable, mais ne passe jamais devant
  const ranges = [...fils].sort((a, b) => RANG[a.kind] - RANG[b.kind]);
  const actif = ranges.find((f) => f.id === canal) ?? ranges[0];
  return (
    <Messagerie
      key={actif.id}
      fils={ranges}
      actif={actif.id}
      joueurId={user.id}
      messages={await getConversationMessages(user.id, actif.id)}
      club={announcements.length > 0 ? { nonLus: unreadIds.length } : null}
    />
  );
}
