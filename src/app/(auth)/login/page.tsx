import { Accueil } from "@/components/auth/Accueil";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "Connexion — VPF" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ lien?: string }>;
}) {
  const { lien } = await searchParams;
  return (
    <Accueil titre="Centre de performance" phrase="Dirigé dans la bonne direction.">
      <LoginForm expiredLink={lien === "expire"} />
    </Accueil>
  );
}
