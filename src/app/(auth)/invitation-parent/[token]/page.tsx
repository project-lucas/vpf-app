import { createAdminClient } from "@/lib/supabase/admin";
import { Accueil, LienExpire } from "@/components/auth/Accueil";
import { ParentSignupForm } from "./ParentSignupForm";

export const metadata = { title: "Invitation parent — VPF" };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function ParentInvitationPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  let valid = false;
  let playerName = "";

  if (UUID_RE.test(token)) {
    const admin = createAdminClient();
    const { data } = await admin
      .from("parent_invitations")
      .select("used_at, player_id")
      .eq("id", token)
      .maybeSingle();
    if (data && !data.used_at) {
      valid = true;
      // le nom du joueur vit dans profiles (même id que players)
      const { data: playerProfile } = await admin
        .from("profiles")
        .select("first_name, last_name")
        .eq("id", data.player_id)
        .maybeSingle();
      if (playerProfile) {
        playerName = `${playerProfile.first_name} ${playerProfile.last_name}`.trim();
      }
    }
  }

  return (
    <Accueil
      titre="Espace parent"
      phrase={
        valid && playerName
          ? `Suivez le parcours de ${playerName} : planning, progrès et échanges avec le coach.`
          : undefined
      }
    >
      {valid ? (
        <ParentSignupForm token={token} />
      ) : (
        <LienExpire>
          Il a peut-être déjà servi. Contactez le coach pour recevoir une nouvelle invitation.
        </LienExpire>
      )}
    </Accueil>
  );
}
