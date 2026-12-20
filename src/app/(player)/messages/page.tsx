import { PageMessages } from "@/components/messages/PageMessages";

export const metadata = { title: "Messages — VPF" };
export const dynamic = "force-dynamic";
// l'envoi d'un message peut déclencher, après coup, la pose de la visio de départ
export const maxDuration = 60;

export default function MessagesPage() {
  return <PageMessages />;
}
