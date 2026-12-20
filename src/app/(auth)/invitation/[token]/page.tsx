import { createAdminClient } from "@/lib/supabase/admin";
import { Accueil, LienExpire } from "@/components/auth/Accueil";
import { SignupForm } from "./SignupForm";

export const metadata = { title: "Invitation — VPF" };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function InvitationPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  let valid = false;
  let coachName = "";

  if (UUID_RE.test(token)) {
    const admin = createAdminClient();
    const { data } = await admin
      .from("invitations")
      .select("used_at, coach:profiles!invitations_coach_id_fkey(first_name, last_name)")
      .eq("id", token)
      .maybeSingle();
    if (data && !data.used_at) {
      valid = true;
      const coach = Array.isArray(data.coach) ? data.coach[0] : data.coach;
      if (coach) coachName = `${coach.first_name} ${coach.last_name}`.trim();
    }
  }

  return (
    <Accueil
      titre="Bienvenue chez VPF"
      phrase={valid && coachName ? `${coachName} t'attend sur le terrain. Crée ton compte.` : undefined}
    >
      {valid ? (
        <SignupForm token={token} />
      ) : (
        <LienExpire>
          Il a peut-être déjà servi. Contacte VPF pour recevoir une nouvelle invitation.
        </LienExpire>
      )}
    </Accueil>
  );
}
