"use client";

import { AXE, type AxeKey } from "@/lib/jeu/axes";
import type { Niveaux } from "@/lib/jeu/niveaux";
import type { HygieneAverages } from "@/lib/hygiene";
import type { HygieneLog, HygieneVideo, PlayerGoal } from "@/lib/types";
import { Objectifs, objectifAtteint } from "@/components/stats/Objectifs";
import { Modal } from "@/components/ui/Modal";
import { useChallenges } from "@/components/challenges/ChallengesFenetre";
import { HygieneForm } from "@/components/hygiene/HygieneForm";
import { MesMoyennes, VideosCoach } from "@/components/hygiene/HygieneJoueur";
import { RulesCard } from "@/components/settings/RulesCard";
import { CarteCompacte } from "./CarteCompacte";
import { CarteJoueur } from "./CarteJoueur";
import { IconesFlottantes, type IconeFlottante } from "./IconesFlottantes";
import { DetailDomaine, RadarJoueur } from "./RadarJoueur";
import { useFenetre } from "./useFenetre";

/**
 * « Ma carte » sur un seul écran : sa carte, ses six niveaux, et le reste
 * (noter sa journée, ses moyennes, les vidéos du coach) dans des icônes
 * flottantes qui ouvrent une fenêtre.
 */
export function MaCarte({
  prenom,
  nom,
  avatarUrl,
  position,
  club,
  categorie,
  note,
  tendance,
  niveaux,
  challenges,
  objectifs,
  hygiene,
}: {
  prenom: string;
  nom: string;
  avatarUrl: string | null;
  position: string | null;
  club: string | null;
  categorie: string | null;
  note: number;
  tendance: number;
  niveaux: Niveaux;
  /** challenges du mois encore à réussir */
  challenges: number;
  /** les objectifs fixés par le coach */
  objectifs: PlayerGoal[];
  /** offre formation : le suivi d'hygiène de vie */
  hygiene: {
    date: string;
    dateLabel: string;
    log: HygieneLog | null;
    moyennes: HygieneAverages;
    videos: HygieneVideo[];
  } | null;
}) {
  const { ouvrir: ouvrirChallenges } = useChallenges();
  const { fenetre, ouvrir, fermer } = useFenetre(hygiene ? { "ma-journee": "journee" } : {});
  const domaine = fenetre && fenetre in AXE ? niveaux.find((n) => n.key === fenetre) : undefined;

  const icones: IconeFlottante[] = [];
  if (hygiene) {
    icones.push({
      cle: "journee",
      illu: "hygiene",
      label: "Ma journée",
      badge: hygiene.log ? "ok" : { texte: "1", ton: "rouge" },
      aide: hygiene.log ? "déjà notée" : "à noter",
    });
    if (hygiene.moyennes.days > 0) icones.push({ cle: "moyennes", illu: "sommeil", label: "Moyennes" });
    if (hygiene.videos.length > 0) icones.push({ cle: "videos", illu: "video", label: "Vidéos" });
  }
  if (objectifs.length > 0) {
    const restants = objectifs.filter((g) => !objectifAtteint(g)).length;
    icones.push({
      cle: "objectifs",
      illu: "objectif",
      label: "Objectifs",
      aide: restants > 0 ? `${restants} à atteindre` : "tous atteints",
    });
  }
  icones.push(
    {
      cle: "challenges",
      illu: "challenges",
      label: "Challenges",
      badge: challenges > 0 ? { texte: String(challenges), ton: "rouge" } : null,
      aide: challenges > 0 ? `${challenges} à réussir ce mois-ci` : undefined,
    },
    { cle: "regles", illu: "regles", label: "Règles" }
  );
  // cinq icônes au plus : les règles se lisent aussi dans le profil
  if (icones.length > 5) icones.pop();

  const titre = domaine
    ? AXE[domaine.key].label
    : {
        carte: "Ma carte",
        journee: "Ma journée",
        moyennes: "Mes moyennes",
        videos: "Envoyé par ton coach",
        objectifs: "Mes objectifs",
        regles: "Monter de niveau",
      }[fenetre ?? ""];

  return (
    <>
      <h1 className="sr-only">Ma carte</h1>
      <CarteCompacte
        prenom={prenom}
        nom={nom}
        avatarUrl={avatarUrl}
        ligne={[position, categorie].filter(Boolean).join(" · ")}
        note={note}
        onOuvrir={() => ouvrir("carte")}
      />
      <RadarJoueur niveaux={niveaux} onChoisir={(a: AxeKey) => ouvrir(a)} />
      <IconesFlottantes
        icones={icones}
        onOuvrir={(cle) => (cle === "challenges" ? ouvrirChallenges() : ouvrir(cle))}
      />

      <Modal open={fenetre !== null} onClose={fermer} title={titre} variant="retro">
        {domaine && (
          <DetailDomaine
            niveau={domaine}
            position={position}
            onChoisir={ouvrir}
            onNoterJournee={hygiene ? () => ouvrir("journee") : undefined}
          />
        )}
        {fenetre === "carte" && (
          <CarteJoueur
            prenom={prenom}
            nom={nom}
            avatarUrl={avatarUrl}
            position={position}
            club={club}
            categorie={categorie}
            note={note}
            tendance={tendance}
          />
        )}
        {fenetre === "carte" && (
          <p className="mt-4 text-[14px] leading-relaxed text-meta">
            Ta note regarde tes six dernières semaines : elle monte et elle descend. Tes niveaux, eux, ne
            redescendent jamais.
          </p>
        )}
        {fenetre === "objectifs" && <Objectifs liste={objectifs} />}
        {fenetre === "journee" && hygiene && (
          <HygieneForm
            frameless
            date={hygiene.date}
            dateLabel={hygiene.dateLabel}
            initial={hygiene.log}
            onSaved={fermer}
          />
        )}
        {fenetre === "moyennes" && hygiene && <MesMoyennes moyennes={hygiene.moyennes} />}
        {fenetre === "videos" && hygiene && <VideosCoach videos={hygiene.videos} />}
        {fenetre === "regles" && <RulesCard />}
      </Modal>
    </>
  );
}
