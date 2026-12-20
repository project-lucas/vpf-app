"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { deleteAnnouncement, publishAnnouncement } from "@/app/actions/messages";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { FormError } from "@/components/ui/FormError";
import { Section } from "@/components/ui/Section";
import { ANNOUNCEMENT_BODY_MAX_LENGTH, ANNOUNCEMENT_TITLE_MAX_LENGTH } from "@/lib/constants";
import { formatAgoFr } from "@/lib/dates";
import type { Announcement, AnnouncementAudience } from "@/lib/types";

const CIBLES: { value: AnnouncementAudience; label: string }[] = [
  { value: "all", label: "Tous les joueurs" },
  { value: "perf", label: "Offre Perf" },
  { value: "formation", label: "Offre Formation" },
];
const NOM_CIBLE: Record<AnnouncementAudience, string> = {
  all: "tous",
  perf: "offre Perf",
  formation: "offre Formation",
};

const joueurs = (n: number) => `${n} joueur${n > 1 ? "s" : ""}`;

/**
 * Écrire à tous les joueurs d'un coup. Le message part en notification et ne se
 * rattrape pas : on montre combien de joueurs le reçoivent, et on confirme.
 */
export function AnnoncesStaff({
  annonces,
  portee,
}: {
  annonces: (Announcement & { auteur: string; lectures: number; supprimable: boolean })[];
  portee: Record<AnnouncementAudience, number>;
}) {
  const [titre, setTitre] = useState("");
  const [corps, setCorps] = useState("");
  const [cible, setCible] = useState<AnnouncementAudience>("all");
  const [confirme, setConfirme] = useState(false);
  const [envoye, setEnvoye] = useState("");
  const [erreur, setErreur] = useState("");
  const [enCours, demarrer] = useTransition();
  const pret = Boolean(titre.trim() && corps.trim());

  /** toute correction annule la demande de confirmation */
  const corriger = () => {
    setConfirme(false);
    setEnvoye("");
    setErreur("");
  };

  function envoyer(e: React.FormEvent) {
    e.preventDefault();
    if (!pret) return;
    if (!confirme) return setConfirme(true);
    demarrer(async () => {
      const r = await publishAnnouncement({ title: titre, body: corps, audience: cible });
      setConfirme(false);
      if (!r.ok) return setErreur(r.error);
      setEnvoye(`Envoyé à ${joueurs(portee[cible])}.`);
      setTitre("");
      setCorps("");
      setCible("all");
    });
  }

  return (
    <>
      <Card>
        <form onSubmit={envoyer} className="space-y-4">
          <div role="group" aria-label="Destinataires" className="grid grid-cols-3 gap-1.5">
            {CIBLES.map((c) => (
              <button
                key={c.value}
                type="button"
                aria-pressed={cible === c.value}
                onClick={() => {
                  corriger();
                  setCible(c.value);
                }}
                className={`min-h-[52px] rounded-xl border px-1.5 text-[13px] font-semibold leading-tight transition-colors ${
                  cible === c.value
                    ? "border-navy-800 bg-navy-800 text-white"
                    : "border-navy-200 bg-white text-navy-600"
                }`}
              >
                {c.label}
                <span className={`block text-[12px] font-medium ${cible === c.value ? "text-white/75" : "text-navy-400"}`}>
                  {portee[c.value]}
                </span>
              </button>
            ))}
          </div>
          <Field label="Titre">
            <Input
              value={titre}
              maxLength={ANNOUNCEMENT_TITLE_MAX_LENGTH}
              placeholder="Stage de février"
              onChange={(e) => {
                corriger();
                setTitre(e.target.value);
              }}
            />
          </Field>
          <Field label="Message">
            <Textarea
              value={corps}
              maxLength={ANNOUNCEMENT_BODY_MAX_LENGTH}
              rows={5}
              placeholder="Ce que les joueurs doivent savoir."
              onChange={(e) => {
                corriger();
                setCorps(e.target.value);
              }}
            />
          </Field>
          {erreur && <FormError>{erreur}</FormError>}
          {envoye && (
            <p role="status" className="text-sm font-semibold text-success">
              {envoye}
            </p>
          )}
          {confirme ? (
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="lg" onClick={() => setConfirme(false)} disabled={enCours}>
                Relire
              </Button>
              <Button type="submit" size="lg" full loading={enCours}>
                Oui, envoyer à {joueurs(portee[cible])}
              </Button>
            </div>
          ) : (
            <Button type="submit" size="lg" full disabled={!pret}>
              Envoyer
            </Button>
          )}
        </form>
      </Card>

      {annonces.length > 0 && (
        <Section title="Déjà envoyés" className="mt-7">
          <ul className="divide-y divide-navy-100">
            {annonces.map((a) => (
              <LigneAnnonce key={a.id} a={a} vises={portee[a.audience]} />
            ))}
          </ul>
        </Section>
      )}
    </>
  );
}

function LigneAnnonce({
  a,
  vises,
}: {
  a: Announcement & { auteur: string; lectures: number; supprimable: boolean };
  vises: number;
}) {
  const [demande, setDemande] = useState(false);
  const [erreur, setErreur] = useState("");
  const [enCours, demarrer] = useTransition();
  return (
    <li className="py-3.5">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-bold text-navy-900">{a.title}</p>
          <p className="mt-0.5 text-[13px] text-navy-400">
            {a.auteur ? `${a.auteur}, ` : ""}
            {formatAgoFr(a.created_at)}
            {a.audience !== "all" ? `, ${NOM_CIBLE[a.audience]}` : ""}
          </p>
        </div>
        <p className="shrink-0 text-right text-[13px] text-navy-500">
          <span className="font-display block text-[18px] font-extrabold leading-none text-navy-900">
            {Math.min(a.lectures, vises)}/{vises}
          </span>
          l&apos;ont lu
        </p>
        {a.supprimable && !demande && (
          <button
            type="button"
            onClick={() => setDemande(true)}
            aria-label={`Supprimer « ${a.title} »`}
            className="-mr-2 -mt-1.5 flex h-10 w-9 items-center justify-center rounded-lg text-navy-300 hover:bg-navy-50 hover:text-danger"
          >
            <Trash2 size={16} />
          </button>
        )}
      </div>
      <p className="mt-1.5 whitespace-pre-wrap break-words text-sm leading-relaxed text-navy-700">{a.body}</p>
      {demande && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="w-full text-[13px] text-navy-500">{erreur || "Il disparaît aussi chez les joueurs."}</span>
          <Button variant="secondary" size="sm" onClick={() => setDemande(false)}>
            Garder
          </Button>
          <Button
            variant="danger"
            size="sm"
            loading={enCours}
            onClick={() =>
              demarrer(async () => {
                const r = await deleteAnnouncement(a.id);
                if (!r.ok) setErreur(r.error);
              })
            }
          >
            Supprimer
          </Button>
        </div>
      )}
    </li>
  );
}
