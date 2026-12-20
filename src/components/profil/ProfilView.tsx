import Link from "next/link";
import { badgeIllu, levelTitle, type BadgeStatus } from "@/lib/gamification";
import { formatDateFr } from "@/lib/dates";
import { chiffre, type EtatChallenge, type LigneRecord } from "@/lib/jeu/challenges";
import { Quote, SectionHead, Tricolore } from "@/components/editorial/primitives";
import { Illu } from "@/components/jeu/Illu";
import { Palmares } from "@/components/challenges/Palmares";
import { LogoutButton } from "@/components/LogoutButton";
import { AvatarUploader } from "@/components/settings/AvatarUploader";
import { NotificationsToggle } from "@/components/settings/NotificationsToggle";
import { PasswordForm } from "@/components/settings/PasswordForm";
import { PlayerInfoForm } from "@/components/settings/PlayerInfoForm";
import { RulesCard } from "@/components/settings/RulesCard";
import { Volet } from "@/components/settings/Volet";

export interface Fiche {
  category: string;
  position: string;
  club: string;
  season_goal: string;
  level: string;
}

/** Le profil : qui je suis, ce que j'ai accompli, puis les réglages. */
export function ProfilView({
  prenom,
  nom,
  avatarUrl,
  coach,
  fiche,
  notifications,
  niveau,
  meilleureSerie,
  etats,
  records,
  badges,
}: {
  prenom: string;
  nom: string;
  avatarUrl: string | null;
  coach: string | null;
  fiche: Fiche;
  notifications: boolean;
  niveau: number;
  meilleureSerie: number;
  etats: EtatChallenge[];
  /** mes marques, en match puis en challenge */
  records: LigneRecord[];
  badges: BadgeStatus[];
}) {
  const reussis = etats.filter((e) => e.reussi).length;
  const mesRecords = records.filter((r) => r.moi !== null);
  const gagnes = badges.filter((b) => b.earned);
  const infos = [fiche.position, fiche.club, coach && `Coach ${coach}`].filter(Boolean).join(" · ");

  return (
    <div className="space-y-10">
      <header>
        <div className="flex items-center gap-4">
          <AvatarUploader
            avatarUrl={avatarUrl}
            initials={`${prenom[0] ?? ""}${nom[0] ?? ""}`.toUpperCase()}
          />
          <div className="min-w-0">
            <Tricolore />
            <h1 className="ed-display mt-2 break-words text-[36px]">
              {prenom}
              <br />
              {nom}
            </h1>
          </div>
        </div>
        {infos && <p className="mt-3 text-[15px] leading-snug text-meta">{infos}</p>}
        {fiche.season_goal && <Quote className="mt-3 text-[18px]">{fiche.season_goal}</Quote>}
        <dl className="mt-5 grid grid-cols-3 divide-x divide-hair">
          <Chiffre valeur={niveau} label={levelTitle(niveau)} sous="niveau" />
          <Chiffre valeur={meilleureSerie} label={meilleureSerie > 1 ? "jours" : "jour"} sous="meilleure série" />
          <Chiffre valeur={reussis} label={reussis > 1 ? "challenges" : "challenge"} sous={reussis > 1 ? "réussis" : "réussi"} />
        </dl>
      </header>

      <section id="palmares" className="scroll-mt-24">
        <SectionHead>Mes challenges</SectionHead>
        <Palmares etats={etats} />
      </section>

      <section id="records" className="scroll-mt-24">
        <SectionHead
          droite={
            <Link
              href="/challenges/records"
              className="inline-flex min-h-11 items-center text-[14px] font-semibold underline decoration-bord decoration-2 underline-offset-4"
            >
              Records de VPF
            </Link>
          }
        >
          Mes records
        </SectionHead>
        {mesRecords.length === 0 ? (
          <p className="mt-2 text-[15px] leading-relaxed text-meta">
            Remplis une feuille de match ou tente un challenge : ta première marque devient ton record.
          </p>
        ) : (
          <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
            {mesRecords.map((r) => (
              <li key={r.slug} className="flex items-center gap-3">
                <Illu nom={r.illu} taille={48} />
                <div className="min-w-0">
                  <p className={`ed-display text-[32px] ${r.vpf?.moi ? "text-or-encre" : ""}`}>
                    {chiffre(r.moi!.valeur)}
                  </p>
                  <p className="mt-1 text-[14px] font-semibold leading-tight">{r.label}</p>
                  <p className="mt-0.5 text-[13px] leading-tight text-meta">
                    {r.vpf?.moi ? "Record de VPF" : formatDateFr(r.moi!.le)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <SectionHead
          droite={
            <Link
              href="/dashboard#trophees"
              className="inline-flex min-h-11 items-center text-[14px] font-semibold underline decoration-bord decoration-2 underline-offset-4"
            >
              Voir les {badges.length}
            </Link>
          }
        >
          Mes trophées
        </SectionHead>
        {gagnes.length === 0 ? (
          <p className="mt-2 text-[15px] leading-relaxed text-meta">
            Ton premier match enregistré te donne ton premier trophée.
          </p>
        ) : (
          <ul className="scrollbar-none -mx-4 mt-2 flex gap-4 overflow-x-auto px-4 pb-1">
            {gagnes.map((b) => (
              <li key={b.key} className="flex w-[76px] shrink-0 flex-col items-center text-center">
                <Illu nom={badgeIllu(b.key)} taille={64} />
                <span className="mt-1.5 text-[13px] font-semibold leading-tight">{b.label}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="regles" className="scroll-mt-24">
        <SectionHead>Les règles</SectionHead>
        <div className="mt-3">
          <RulesCard />
        </div>
      </section>

      <section id="reglages" className="scroll-mt-24">
        <SectionHead>Réglages</SectionHead>
        <div className="mt-3 border-b border-hair pb-5">
          <NotificationsToggle enabled={notifications} />
        </div>
        <div className="divide-y divide-hair">
          <Volet
            titre="Ma fiche basket"
            sous={[fiche.category, fiche.position, fiche.level].filter(Boolean).join(", ") || "À compléter"}
          >
            <PlayerInfoForm initial={fiche} />
          </Volet>
          <Volet titre="Mot de passe">
            <PasswordForm />
          </Volet>
        </div>
        <div className="mt-6">
          <LogoutButton />
        </div>
      </section>
    </div>
  );
}

function Chiffre({ valeur, label, sous }: { valeur: number; label: string; sous: string }) {
  return (
    <div className="flex flex-col px-3 first:pl-0 last:pr-0">
      <dd className="ed-display order-1 text-[40px]">{valeur}</dd>
      <dt className="order-2 mt-1 text-[14px] font-semibold leading-tight">{label}</dt>
      <dd className="order-3 text-[13px] text-meta">{sous}</dd>
    </div>
  );
}
