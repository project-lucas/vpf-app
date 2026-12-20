"use client";

import { Modal } from "@/components/ui/Modal";
import { useJeu } from "@/components/jeu/Jeu";
import { RECORD_LABELS, XP_VALUES, type MatchRecords, type RecordKey } from "@/lib/gamification";
import { MatchStatForm } from "./MatchStatForm";

/** Record(s) battu(s) : un seul plein écran, même pour plusieurs marques. */
function feteRecords(records: RecordKey[]) {
  return {
    illu: "badge-record-battu",
    surtitre: records.length > 1 ? `${records.length} records battus` : "Nouveau record",
    titre: RECORD_LABELS[records[0]],
    phrase:
      records.length > 1
        ? `Et aussi : ${records.slice(1).map((k) => RECORD_LABELS[k].toLowerCase()).join(", ")}.`
        : "Ta meilleure marque en match. Elle s'affiche sur ton profil.",
    xp: XP_VALUES.match,
  };
}

/** Après une feuille enregistrée : l'XP, et le plein écran si un record tombe. */
export function useFeuilleEnregistree() {
  const { gagner, feter } = useJeu();
  return (battus: RecordKey[]) => {
    const centre = new DOMRect(window.innerWidth / 2, window.innerHeight / 2, 0, 0);
    gagner(XP_VALUES.match, "technique", battus.length ? null : centre);
    if (battus.length > 0) feter(feteRecords(battus));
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
        onSuccess={(battus) => {
          onClose();
          enregistree(battus);
        }}
      />
    </Modal>
  );
}
