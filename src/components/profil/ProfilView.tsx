"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { SuiviActivite } from "@/lib/jeu/stats";
import { ActivityTrackerCard } from "@/components/stats/ActivityTrackerCard";
import { useFenetre } from "@/components/jeu/useFenetre";
import { LogoutButton } from "@/components/LogoutButton";
import { AvatarUploader } from "@/components/settings/AvatarUploader";
import { NotificationsToggle } from "@/components/settings/NotificationsToggle";
import { PasswordForm } from "@/components/settings/PasswordForm";
import { PlayerInfoForm } from "@/components/settings/PlayerInfoForm";
import { RulesCard } from "@/components/settings/RulesCard";
import { Modal } from "@/components/ui/Modal";

export interface Fiche {
  category: string;
  position: string;
  club: string;
  season_goal: string;
  level: string;
}

/**
 * Le profil : qui je suis, puis une liste de lignes rangées en deux groupes
 * (trophées, challenges et records sont dans Stats, pas en double ici).
 * Volontairement sans illustration : un écran de réglages se lit, il ne se
 * joue pas. Chaque ligne ouvre une fenêtre ou mène à l'écran concerné.
 */
export function ProfilView({
  prenom,
  nom,
  avatarUrl,
  coach,
  fiche,
  notifications,
  activites,
  today,
}: {
  prenom: string;
  nom: string;
  avatarUrl: string | null;
  coach: string | null;
  fiche: Fiche;
  notifications: boolean;
  /** chaque activité pointée au moins une fois, pour « Mon année » */
  activites: SuiviActivite[];
  today: string;
}) {
  const { fenetre, ouvrir, fermer } = useFenetre({ regles: "regles" });
  // le formulaire repart de la fiche enregistrée à chaque ouverture
  const [ouverture, setOuverture] = useState(0);
  const infos = [fiche.position, fiche.category, fiche.club].filter(Boolean).join(" · ");

  return (
    <div className="space-y-7">
      <header className="flex flex-col items-center text-center">
        <AvatarUploader
          avatarUrl={avatarUrl}
          initials={`${prenom[0] ?? ""}${nom[0] ?? ""}`.toUpperCase()}
        />
        <h1 className="ed-display mt-3 max-w-full break-words text-[32px]">
          {prenom} {nom}
        </h1>
        {infos && <p className="mt-1.5 text-[15px] leading-snug text-meta">{infos}</p>}
      </header>

      <Groupe titre="Moi">
        <Ligne
          titre="Ma fiche"
          valeur={infos ? undefined : "À compléter"}
          onOuvrir={() => {
            setOuverture((n) => n + 1);
            ouvrir("fiche");
          }}
        />
        {coach && <Ligne titre="Mon coach" valeur={coach} href="/messages" />}
        {activites.length > 0 && (
          <Ligne
            titre="Mon année"
            valeur={`${activites.length} activité${activites.length > 1 ? "s" : ""}`}
            onOuvrir={() => ouvrir("annee")}
          />
        )}
      </Groupe>

      <Groupe titre="Réglages" id="reglages">
        <li className="px-4 py-3.5">
          <NotificationsToggle enabled={notifications} sobre />
        </li>
        <Ligne titre="Mot de passe" onOuvrir={() => ouvrir("motdepasse")} />
        <Ligne titre="Comment gagner des XP" onOuvrir={() => ouvrir("regles")} />
      </Groupe>

      <LogoutButton discret />

      <Modal open={fenetre === "fiche"} onClose={fermer} title="Ma fiche" variant="retro">
        <PlayerInfoForm key={ouverture} initial={fiche} />
      </Modal>
      <Modal open={fenetre === "annee"} onClose={fermer} title="Mon année" variant="retro">
        <div className="-mt-3 divide-y divide-hair">
          {activites.map((s) => (
            <ActivityTrackerCard key={s.cle} suivi={s} today={today} />
          ))}
        </div>
      </Modal>
      <Modal open={fenetre === "motdepasse"} onClose={fermer} title="Mot de passe" variant="retro">
        <PasswordForm />
      </Modal>
      <Modal open={fenetre === "regles"} onClose={fermer} title="Gagner des XP" variant="retro">
        <RulesCard />
      </Modal>
    </div>
  );
}

function Groupe({ titre, id, children }: { titre: string; id?: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24">
      <h2 className="px-1 text-[15px] font-bold text-meta">{titre}</h2>
      <ul className="mt-2 divide-y divide-hair overflow-hidden rounded-[20px] border-2 border-bord bg-card">
        {children}
      </ul>
    </section>
  );
}

/** Une ligne : un nom, la valeur du moment, un chevron. Rien d'autre. */
function Ligne({
  titre,
  valeur,
  href,
  onOuvrir,
}: {
  titre: string;
  valeur?: string;
  href?: string;
  onOuvrir?: () => void;
}) {
  const classe = "flex min-h-[54px] w-full items-center gap-3 px-4 text-left active:bg-ink/5";
  const contenu = (
    <>
      <span className="shrink-0 text-[17px] font-bold">{titre}</span>
      <span className="min-w-0 flex-1 truncate text-right text-[15px] text-meta">{valeur}</span>
      <ChevronRight size={20} aria-hidden className="-mr-1 shrink-0 text-muted" />
    </>
  );
  return (
    <li>
      {href ? (
        <Link href={href} className={classe}>
          {contenu}
        </Link>
      ) : (
        <button type="button" onClick={onOuvrir} aria-haspopup="dialog" className={classe}>
          {contenu}
        </button>
      )}
    </li>
  );
}
