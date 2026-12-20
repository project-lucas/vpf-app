"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { FileText } from "lucide-react";
import { addCoachNote, deleteCoachNote } from "@/app/actions/coach";
import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";
import { Modal } from "@/components/ui/Modal";
import { TrashIcon } from "@/components/icons";
import { COACH_NOTE_MAX_LENGTH } from "@/lib/constants";
import { formatDateFr, parisNow } from "@/lib/dates";
import type { StaffNote } from "@/lib/player-notes";

/**
 * L'icône feuille du tableau de l'accueil : la note privée « À savoir » d'un
 * joueur. Grise et vide tant qu'il n'y a rien, orange dès qu'une note attend
 * d'être lue. Un clic ouvre les notes et le champ où coller un texte.
 *
 * Le brouillon vit ici, pas dans la fenêtre : la fermer par mégarde ne perd
 * pas le texte qu'on vient de coller.
 */
export function PlayerNoteButton({
  playerId,
  playerName,
  notes,
}: {
  playerId: string;
  playerName: string;
  notes: StaffNote[];
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  // note dont la corbeille vient d'être touchée : un second clic confirme
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const field = useRef<HTMLTextAreaElement>(null);

  const filled = notes.length > 0;
  const tooLong = draft.trim().length > COACH_NOTE_MAX_LENGTH;

  // rien à lire : le curseur va droit dans le champ (après le focus de Modal)
  useEffect(() => {
    if (!open || filled) return;
    const id = requestAnimationFrame(() => field.current?.focus());
    return () => cancelAnimationFrame(id);
  }, [open, filled]);

  function close() {
    setOpen(false);
    setConfirmId(null);
    setError(null);
  }

  function save() {
    if (!draft.trim() || tooLong) return;
    startTransition(async () => {
      const r = await addCoachNote(playerId, draft);
      setError(r.ok ? null : r.error);
      if (r.ok) setDraft("");
    });
  }

  function remove(noteId: string) {
    if (confirmId !== noteId) {
      setConfirmId(noteId);
      return;
    }
    startTransition(async () => {
      const r = await deleteCoachNote(noteId, playerId);
      setError(r.ok ? null : r.error);
      setConfirmId(null);
    });
  }

  const label = filled ? `À savoir sur ${playerName}` : `Ajouter une note « À savoir » sur ${playerName}`;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={label}
        title={filled ? `À savoir : ${notes[0].content.slice(0, 160)}` : label}
        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-600/40 ${
          filled
            ? "bg-accent text-white hover:brightness-95"
            : "border border-navy-100 text-navy-300 hover:bg-navy-50 hover:text-navy-600"
        }`}
      >
        <FileText size={16} aria-hidden="true" />
      </button>

      <Modal open={open} onClose={close} title={`À savoir : ${playerName}`}>
        {filled && (
          <ul className="mb-4 space-y-2">
            {notes.map((n) => (
              <li key={n.id} className="rounded-xl bg-accent-soft p-3">
                <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-navy-900">{n.content}</p>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-navy-500">
                    {n.authorName ? `${n.authorName} · ` : ""}
                    {formatDateFr(parisNow(new Date(n.at)).date)}
                  </span>
                  {confirmId === n.id ? (
                    <span className="inline-flex items-center gap-3 text-xs font-bold">
                      <button type="button" onClick={() => setConfirmId(null)} className="text-navy-500 hover:underline">
                        Annuler
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(n.id)}
                        disabled={isPending}
                        className="text-danger hover:underline disabled:opacity-50"
                      >
                        Supprimer pour de bon
                      </button>
                    </span>
                  ) : (
                    <IconButton
                      tone="danger"
                      onClick={() => remove(n.id)}
                      disabled={isPending}
                      aria-label="Supprimer la note"
                    >
                      <TrashIcon size={15} />
                    </IconButton>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}

        <label className="block">
          <span className="mb-1.5 block text-sm font-bold text-navy-900">
            {filled ? "Ajouter une note" : "À savoir :"}
          </span>
          <textarea
            ref={field}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Écris ou colle ici ce qu'il faut savoir sur ce joueur (notes de la visio, infos importantes…)"
            rows={filled ? 4 : 8}
            className="w-full rounded-xl border border-navy-200 px-3.5 py-2.5 text-sm leading-relaxed focus:border-navy-600 focus:outline-none"
          />
        </label>
        {(error || tooLong) && (
          <p className="mt-2 rounded-xl bg-danger-soft px-3 py-2 text-sm font-semibold text-danger">
            {tooLong
              ? `Texte trop long : ${draft.trim().length.toLocaleString("fr-FR")} signes, ${COACH_NOTE_MAX_LENGTH.toLocaleString("fr-FR")} au plus. Coupe-le en deux notes.`
              : error}
          </p>
        )}
        <div className="mt-3">
          <Button full onClick={save} loading={isPending} disabled={isPending || !draft.trim() || tooLong}>
            Enregistrer
          </Button>
        </div>
        <p className="mt-2 text-center text-[11px] text-navy-400">
          Note privée : lue par le staff, jamais par le joueur ni ses parents.
        </p>
      </Modal>
    </>
  );
}
