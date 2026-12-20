import { Accueil } from "@/components/auth/Accueil";
import { NewPasswordForm } from "./NewPasswordForm";

export const metadata = { title: "Nouveau mot de passe — VPF" };

/**
 * Fin du parcours « mot de passe oublié » : la session vient d'être ouverte
 * par le lien de l'email (`/auth/callback`), on choisit le nouveau mot de
 * passe puis on entre dans l'app.
 */
export default function NewPasswordPage() {
  return (
    <Accueil titre="Nouveau mot de passe" phrase="Choisis-le, puis tu entres directement dans l'app.">
      <NewPasswordForm />
    </Accueil>
  );
}
