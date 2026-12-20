import { channelId, parseChannelId } from "@/lib/channels";
import { PageMessages } from "@/components/messages/PageMessages";

export const metadata = { title: "Messages — VPF" };
export const dynamic = "force-dynamic";
// l'envoi d'un message peut déclencher, après coup, la pose de la visio de départ
export const maxDuration = 60;

/** Le lien d'une notification : le même écran, sur la discussion demandée. */
export default async function DiscussionPage({ params }: { params: Promise<{ canal: string }> }) {
  return <PageMessages canal={channelId(parseChannelId(decodeURIComponent((await params).canal)))} />;
}
