"use client";

import { Modal } from "@/components/ui/Modal";
import { useJeu, type Fete } from "@/components/jeu/Jeu";
import type { ExploitsMatch } from "@/app/actions/player";
import { chiffre } from "@/lib/jeu/challenges";
import { RECORD_LABELS, XP_VALUES, type MatchRecords, type RecordKey } from "@/lib/gamification";
import { MatchStatForm } from "./MatchStatForm";

/**
 * Un match peut tout faire tomber d'un coup : un record de VPF, le challenge du
 * mois, des records personnels. Un seul plein écran, le plus fort en grand, le
 * reste en lignes, et l'XP totale.
 */
function feteMatch(persos: RecordKey[], { challenge, recordsVpf }: ExploitsMatch): Fete | null {
  const xp = XP_VALUES.match + (challenge?.xp ?? 0);
  const ligneChallenge = challenge ? [{ illu: "medaille", texte: "Challenge du mois réussi" }] : [];

  if (recordsVpf.length > 0) {
    const [r, ...autres] = recordsVpf;
    return {
      illu: "record",
      surtitre: "Record de VPF",
      titre: r.unit === "points" ? `${r.valeur} points` : `${r.valeur} ${r.label.toLowerCase()}`,
      phrase: "Dans un match, personne au centre n'a fait mieux. Ton nom est sur le tableau.",
      xp,
      lignes: [
        ...ligneChallenge,
        ...autres.map((a) => ({ illu: "record", texte: `Record aussi : ${a.label.toLowerCase()}` })),
      ],
    };
  }
  const lignesPersos = persos.map((k) => ({
    illu: "badge-record-battu",
    texte: `Record personnel : ${RECORD_LABELS[k].toLowerCase()}`,
  }));
  if (challenge) {
    return {
      illu: challenge.illu,
      surtitre: "Challenge réussi",
      titre: challenge.titre,
      phrase: `${chiffre(challenge.valeur)} ${challenge.unit}, la cible était à ${chiffre(challenge.cible)}.`,
      xp,
      lignes: lignesPersos.slice(0, 2),
    };
  }
  if (persos.length > 0) {
    return {
      illu: "badge-record-battu",
      surtitre: persos.length > 1 ? `${persos.length} records battus` : "Nouveau record",
      titre: RECORD_LABELS[persos[0]],
      phrase:
        persos.length > 1
          ? `Et aussi : ${persos.slice(1).map((k) => RECORD_LABELS[k].toLowerCase()).join(", ")}.`
          : "Ta meilleure marque en match. Elle s'affiche sur ton profil.",
      xp,
    };
  }
  return null;
}

/** Après une feuille enregistrée : l'XP, et le plein écran si quelque chose tombe. */
export function useFeuilleEnregistree() {
  const { gagner, feter } = useJeu();
  return (persos: RecordKey[], exploits: ExploitsMatch) => {
    const fete = feteMatch(persos, exploits);
    const centre = new DOMRect(window.innerWidth / 2, window.innerHeight / 2, 0, 0);
    gagner(XP_VALUES.match + (exploits.challenge?.xp ?? 0), "technique", fete ? null : centre);
    if (fete) feter({ ...fete, axe: "technique" });
  };
}

/** La feuille de match en fenêtre (Planning et Stats). */
export function FeuilleMatch({
  open,
  onClose,
  records,
}: {
  open: boolean;
  onClose: () => void;
  records?: MatchRecords;
}) {
  const enregistree = useFeuilleEnregistree();
  return (
    <Modal open={open} onClose={onClose} title="Ma feuille de match" variant="retro">
      <MatchStatForm
        records={records}
        onSuccess={(battus, exploits) => {
          onClose();
          enregistree(battus, exploits);
        }}
      />
    </Modal>
  );
}
