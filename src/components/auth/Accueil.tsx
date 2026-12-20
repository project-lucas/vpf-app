import type { ReactNode } from "react";
import { Tricolore } from "@/components/editorial/primitives";

/**
 * La page d'entrée (connexion, invitations, mot de passe) : l'emblème VPF, un
 * titre, le formulaire. Même fond que l'app, pour tous les rôles.
 */
export function Accueil({
  titre,
  children,
  phrase,
}: {
  titre: ReactNode;
  phrase?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="ed ed-terrain flex min-h-dvh flex-col items-center justify-center px-5 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-7 flex flex-col items-center text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/jeu/embleme.webp" alt="VPF" width={317} height={474} className="h-[150px] w-auto" />
          <Tricolore className="mt-6" />
          <h1 className="ed-display mt-2.5 text-balance text-[38px]">{titre}</h1>
          {phrase && <p className="mt-2 text-[15px] leading-relaxed text-meta">{phrase}</p>}
        </div>
        {children}
      </div>
    </main>
  );
}

/** Lien d'invitation déjà utilisé ou inconnu. */
export function LienExpire({ children }: { children: ReactNode }) {
  return (
    <div className="ed-carte p-5 text-center">
      <p className="ed-value text-[22px] text-ink">Ce lien ne marche plus</p>
      <p className="mt-2 text-[15px] leading-relaxed text-meta">{children}</p>
    </div>
  );
}
