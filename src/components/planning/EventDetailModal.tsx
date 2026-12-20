"use client";

import Link from "next/link";
import { EVENT_TYPE_DETAILS, eventLabel, formatDuration, WEEKDAY_LABELS } from "@/lib/constants";
import { formatTime } from "@/lib/dates";
import { xpEvenement } from "@/lib/gamification";
import { AXE, AXE_EVENEMENT, illuEvenement } from "@/lib/jeu/axes";
import { CheckIcon } from "@/components/icons";
import { Illu } from "@/components/jeu/Illu";
import { Modal } from "@/components/ui/Modal";
import type { EventCompletion, PlannedEvent } from "@/lib/types";

/** Les conseils d'une activité du planning : à quoi elle sert, comment la réussir. */
export function EventDetailModal({
  event,
  completion,
  open,
  onClose,
  onCocher,
}: {
  event: PlannedEvent;
  completion?: EventCompletion;
  open: boolean;
  onClose: () => void;
  /** absent : l'activité est à venir, elle ne se coche pas encore */
  onCocher?: (bouton: HTMLElement) => void;
}) {
  // ?? autre : un type ajouté en base avant le déploiement du client ne doit pas faire crasher la fiche
  const details = EVENT_TYPE_DETAILS[event.event_type] ?? EVENT_TYPE_DETAILS.autre;
  const axe = AXE[AXE_EVENEMENT[event.event_type] ?? "mental"];
  const avecSeances = event.event_type === "training_basket" || event.event_type === "prep_physique";
  const fait = completion?.status === "done";

  return (
    <Modal open={open} onClose={onClose} variant="retro" title={eventLabel(event)}>
      <div className="-mt-2 flex items-center gap-4">
        <Illu nom={illuEvenement(event)} taille={92} />
        <div className="min-w-0">
          <p className="text-[14px] font-semibold" style={{ color: axe.couleur }}>
            {axe.label}
          </p>
          <p className="ed-value mt-1 text-[22px] text-ink">
            {WEEKDAY_LABELS[event.weekday - 1]} {formatTime(event.event_time)}
          </p>
          <p className="mt-1 text-[14px] text-meta">{formatDuration(event.duration_minutes)}</p>
        </div>
      </div>

      <p className="mt-4 text-[15px] leading-relaxed text-ink">{details.description}</p>

      <ul className="mt-3 divide-y divide-hair border-y border-hair">
        {details.exercises.map((ex) => (
          <li key={ex} className="flex items-start gap-2.5 py-2.5 text-[15px] leading-snug text-ink">
            <CheckIcon size={18} strokeWidth={3} className="mt-0.5 shrink-0 text-warm" />
            {ex}
          </li>
        ))}
      </ul>
      <p className="mt-2.5 text-[13px] text-meta">Durée conseillée : {details.duration}</p>

      {completion?.comment && (
        <p className="mt-3 rounded-2xl bg-paper px-3.5 py-2.5 text-[14px] text-ink">{completion.comment}</p>
      )}

      <div className="mt-4 flex flex-col gap-2.5">
        {fait ? (
          <p className="ed-value flex items-center justify-center gap-2 py-2 text-[20px] text-or-encre">
            <CheckIcon size={22} strokeWidth={3} /> C&apos;est fait
          </p>
        ) : onCocher ? (
          <button
            type="button"
            onClick={(e) => onCocher(e.currentTarget)}
            className="ed-btn ed-btn-rouge w-full"
          >
            C&apos;est fait <span className="text-[17px] text-white/85">+{xpEvenement(event.event_type)} XP</span>
          </button>
        ) : null}
        {avecSeances && (
          <Link href="/seances" className="ed-btn ed-btn-clair w-full">
            Voir mes séances
          </Link>
        )}
      </div>
    </Modal>
  );
}
