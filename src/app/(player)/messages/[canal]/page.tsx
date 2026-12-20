import { redirect } from "next/navigation";
import { createClient, getCachedUser } from "@/lib/supabase/server";
import { getConversationMessages } from "@/app/actions/messages";
import { channelId, parseChannelId } from "@/lib/channels";
import { getConversationChannels } from "@/lib/conversations";
import { Discussion } from "@/components/messages/Discussion";

export const metadata = { title: "Discussion — VPF" };
export const dynamic = "force-dynamic";
// l'envoi d'un message peut déclencher, après coup, la pose de la visio de départ
export const maxDuration = 60;

export default async function DiscussionPage({ params }: { params: Promise<{ canal: string }> }) {
  const user = await getCachedUser();
  if (!user) return null;
  const canal = channelId(parseChannelId(decodeURIComponent((await params).canal)));
  const supabase = await createClient();
  const [fils, messages] = await Promise.all([
    getConversationChannels(supabase, { playerId: user.id, viewerId: user.id, viewer: "player" }),
    getConversationMessages(user.id, canal),
  ]);
  const fil = fils.find((f) => f.id === canal);
  // un fil qui n'existe pas (ou plus) pour ce joueur : retour à la liste
  if (!fil) redirect("/messages");

  return <Discussion fil={fil} joueurId={user.id} messages={messages} />;
}
