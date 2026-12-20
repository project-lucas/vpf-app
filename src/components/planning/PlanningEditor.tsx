"use client";

import { useState, useTransition } from "react";
import { Minus, Plus } from "lucide-react";
import { addPlannedEvent, deletePlannedEvent } from "@/app/actions/planning";
import {
  DEFAULT_EVENT_MINUTES,
  DURATION_OPTIONS,
  EVENT_TYPES,
  EVENT_TYPE_LABELS,
  eventLabel,
  formatDuration,
  HOUR_SLOTS,
  MINUTE_SLOTS,
  WEEKDAY_LABELS,
  WEEKDAY_LABELS_SHORT,
} from "@/lib/constants";
import { ALL_WEEKDAYS, weekdaysLabel } from "@/lib/weekdays";
import { formatTime } from "@/lib/dates";
import { tapFeedback } from "@/lib/feedback";
import { illuEvenement, ILLU_EVENEMENT, ILLU_PERSO } from "@/lib/jeu/axes";
import { EdButton, EdField, EdInput } from "@/components/editorial/forms";
import { Illu } from "@/components/jeu/Illu";
import { TrashIcon } from "@/components/icons";
import type { EventType, PlannedEvent } from "@/lib/types";

/** Les activités perso : une icône par illustration (la base garde son nom). */
const ICONES_PERSO = Object.entries(ILLU_PERSO).filter(
  ([, illu], i, tous) => tous.findIndex(([, x]) => x === illu) === i
);

/** Liste d'options de durée incluant toujours la valeur courante. */
function durationChoices(current: number): number[] {
  return Array.from(new Set([...DURATION_OPTIONS, current])).sort((a, b) => a - b);
}

/** Stepper − / + : la valeur au centre, un tap par cran — zéro scroll. */
function Stepper({
  value,
  onPrev,
  onNext,
  prevLabel,
  nextLabel,
}: {
  value: string;
  onPrev: () => void;
  onNext: () => void;
  prevLabel: string;
  nextLabel: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <EdButton variant="ghost" onClick={onPrev} aria-label={prevLabel} className="!w-12 !px-0">
        <Minus size={18} strokeWidth={3} />
      </EdButton>
      <p className="ed-value min-w-0 flex-1 truncate text-center text-[26px] text-ink" aria-live="polite">
        {value}
      </p>
      <EdButton variant="ghost" onClick={onNext} aria-label={nextLabel} className="!w-12 !px-0">
        <Plus size={18} strokeWidth={3} />
      </EdButton>
    </div>
  );
}

/** Une case à choisir (jour, minutes) : navy quand elle est prise. */
function Choix({
  actif,
  onClick,
  label,
  children,
}: {
  actif: boolean;
  onClick: () => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={actif}
      aria-label={label}
      onClick={onClick}
      className={`ed-value h-11 rounded-xl border-2 text-[17px] transition-transform active:scale-95 ${
        actif ? "border-ink bg-ink text-white" : "border-bord bg-card text-meta"
      }`}
    >
      {children}
    </button>
  );
}

/**
 * Éditeur de semaine type — utilisé par le joueur (page Planning) et par le
 * coach (fiche joueur). La RLS autorise les deux. Le type « Activité perso »
 * laisse le joueur nommer son activité et choisir son illustration ; elle est
 * ensuite suivie comme les autres.
 */
export function PlanningEditor({ playerId, events }: { playerId: string; events: PlannedEvent[] }) {
  const [isPending, startTransition] = useTransition();
  const [eventType, setEventType] = useState<EventType>("training_basket");
  // un ou plusieurs jours : « lundi, mercredi et vendredi » en une action
  const [weekdays, setWeekdays] = useState<number[]>([1]);
  const [time, setTime] = useState("18:00");
  const [duration, setDuration] = useState(DEFAULT_EVENT_MINUTES.training_basket);
  const [customName, setCustomName] = useState("");
  const [customIcon, setCustomIcon] = useState("flame");
  const [error, setError] = useState("");
  // Où le formulaire d'ajout est déplié : replié par défaut (la semaine se
  // lit d'abord), en tête via le bouton général, ou sous le jour dont on a
  // tapé le « + » — l'événement se crée là où on le voit arriver.
  const [formAt, setFormAt] = useState<"top" | number | null>(null);
  // une suppression se confirme : elle retire l'activité de toutes les semaines
  const [aRetirer, setARetirer] = useState<string | null>(null);

  const [hour, minute] = time.split(":");
  const isCustom = eventType === "autre";

  function openFormFor(day: number) {
    setWeekdays([day]);
    setError("");
    setFormAt(day);
  }

  // L'heure boucle sur les créneaux 06 h → 22 h (après 22 h on revient à 6 h).
  function shiftHour(delta: number) {
    const idx = HOUR_SLOTS.indexOf(hour);
    const next =
      idx === -1
        ? delta > 0
          ? HOUR_SLOTS[0]
          : HOUR_SLOTS[HOUR_SLOTS.length - 1]
        : HOUR_SLOTS[(idx + delta + HOUR_SLOTS.length) % HOUR_SLOTS.length];
    setTime(`${next}:${minute}`);
  }

  // La durée parcourt les crans proposés, bornée aux extrémités (2 min → 3 h).
  function shiftDuration(delta: number) {
    const choices = durationChoices(duration);
    const idx = choices.indexOf(duration);
    setDuration(choices[Math.min(choices.length - 1, Math.max(0, idx + delta))]);
  }

  function add() {
    setError("");
    startTransition(async () => {
      const result = await addPlannedEvent(playerId, {
        event_type: eventType,
        weekday: weekdays,
        event_time: time,
        duration_minutes: duration,
        custom_name: isCustom ? customName : undefined,
        custom_icon: isCustom ? customIcon : undefined,
        // la couleur du domaine Mental, où comptent les activités perso
        custom_color: isCustom ? "purple" : undefined,
      });
      if (!result.ok) return setError(result.error);
      tapFeedback();
      setFormAt(null);
    });
  }

  function remove(eventId: string) {
    startTransition(async () => {
      await deletePlannedEvent(eventId, playerId);
      setARetirer(null);
    });
  }

  const form = (
    <div className="ed-carte p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="ed-value text-[22px] text-ink">
          {typeof formAt === "number" ? WEEKDAY_LABELS[formAt - 1] : "Ajouter"}
        </h3>
        <button
          type="button"
          onClick={() => setFormAt(null)}
          className="-mr-2 min-h-11 px-2 text-[14px] font-semibold text-meta underline underline-offset-4"
        >
          Fermer
        </button>
      </div>
      <div className="space-y-5">
        <div role="group" aria-label="Type d'activité" className="grid grid-cols-3 gap-x-1.5 gap-y-2">
          {[...EVENT_TYPES, "autre" as const].map((t) => {
            const actif = t === eventType;
            return (
              <button
                key={t}
                type="button"
                aria-pressed={actif}
                onClick={() => {
                  setEventType(t);
                  // la durée suit le défaut du type choisi (modifiable ensuite)
                  setDuration(DEFAULT_EVENT_MINUTES[t]);
                }}
                className={`flex min-h-[92px] flex-col items-center justify-start rounded-2xl border-2 px-1 pb-1.5 pt-2 text-center transition-transform active:scale-95 ${
                  actif ? "border-ink bg-paper" : "border-transparent"
                }`}
              >
                <Illu
                  nom={t === "autre" ? illuEvenement({ event_type: t, custom_icon: customIcon }) : ILLU_EVENEMENT[t]}
                  taille={46}
                />
                <span
                  className={`mt-1 text-[13px] font-semibold leading-[1.15] ${actif ? "text-ink" : "text-meta"}`}
                >
                  {t === "autre" ? "Autre chose" : EVENT_TYPE_LABELS[t]}
                </span>
              </button>
            );
          })}
        </div>

        {/* Activité perso : nom + illustration choisis par le joueur */}
        {isCustom && (
          <>
            <EdField label="Nom de l'activité">
              <EdInput
                value={customName}
                onChange={(e) => setCustomName(e.target.value.slice(0, 40))}
                placeholder="Natation, vélo, piano…"
              />
            </EdField>
            <div role="group" aria-label="Illustration" className="grid grid-cols-6 gap-1">
              {ICONES_PERSO.map(([icone, illu]) => (
                <button
                  key={icone}
                  type="button"
                  onClick={() => setCustomIcon(icone)}
                  aria-label={illu}
                  aria-pressed={customIcon === icone}
                  className={`flex h-12 items-center justify-center rounded-xl border-2 transition-transform active:scale-90 ${
                    customIcon === icone ? "border-ink bg-paper" : "border-transparent"
                  }`}
                >
                  <Illu nom={illu} taille={36} />
                </button>
              ))}
            </div>
          </>
        )}

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <p className="text-[13px] font-semibold text-ink">
              {weekdays.length > 1 ? weekdaysLabel(weekdays) : "Quel jour ?"}
            </p>
            <button
              type="button"
              onClick={() => setWeekdays(weekdays.length === 7 ? [] : ALL_WEEKDAYS)}
              className="-my-2 -mr-1 min-h-11 px-1 text-[13px] font-semibold text-meta underline underline-offset-4"
            >
              {weekdays.length === 7 ? "Aucun jour" : "Chaque jour"}
            </button>
          </div>
          {/* multi-sélection : un tap par jour */}
          <div className="grid grid-cols-7 gap-1.5">
            {WEEKDAY_LABELS_SHORT.map((label, i) => {
              const day = i + 1;
              const active = weekdays.includes(day);
              return (
                <Choix
                  key={day}
                  actif={active}
                  label={WEEKDAY_LABELS[i]}
                  onClick={() =>
                    setWeekdays(
                      active
                        ? weekdays.filter((d) => d !== day)
                        : [...weekdays, day].sort((a, b) => a - b)
                    )
                  }
                >
                  {label[0]}
                </Choix>
              );
            })}
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-[13px] font-semibold text-ink">À quelle heure ?</p>
          {/* un tap = une heure (boucle 06 h → 22 h), les minutes en dessous */}
          <Stepper
            value={`${hour} h ${minute}`}
            prevLabel="Une heure plus tôt"
            nextLabel="Une heure plus tard"
            onPrev={() => shiftHour(-1)}
            onNext={() => shiftHour(1)}
          />
          <div className="mt-2 grid grid-cols-4 gap-1.5">
            {MINUTE_SLOTS.map((m) => (
              <Choix key={m} actif={minute === m} label={`${m} minutes`} onClick={() => setTime(`${hour}:${m}`)}>
                :{m}
              </Choix>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-[13px] font-semibold text-ink">Combien de temps ?</p>
          <Stepper
            value={formatDuration(duration)}
            prevLabel="Durée plus courte"
            nextLabel="Durée plus longue"
            onPrev={() => shiftDuration(-1)}
            onNext={() => shiftDuration(1)}
          />
        </div>

        {error && (
          <p role="alert" className="text-[14px] font-semibold text-danger">
            {error}
          </p>
        )}
        <EdButton
          variant="red"
          full
          onClick={add}
          disabled={isPending || weekdays.length === 0 || (isCustom && !customName.trim())}
        >
          {weekdays.length > 1 ? `Ajouter sur ${weekdays.length} jours` : "Ajouter"}
        </EdButton>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Bouton général : formulaire en tête, jour = le dernier choisi */}
      {formAt === "top" ? (
        form
      ) : formAt === null ? (
        <EdButton
          variant="red"
          full
          onClick={() => {
            setError("");
            setFormAt("top");
          }}
        >
          <Plus size={20} strokeWidth={3} /> Ajouter une activité
        </EdButton>
      ) : null}

      {/* Semaine complète */}
      {WEEKDAY_LABELS.map((label, i) => {
        const day = i + 1;
        const dayEvents = events.filter((e) => e.weekday === day);
        return (
          <section key={day} aria-label={label}>
            <div className="flex items-center justify-between gap-2">
              <h3 className="ed-value text-[22px] text-ink">{label}</h3>
              <button
                type="button"
                onClick={() => (formAt === day ? setFormAt(null) : openFormFor(day))}
                aria-label={`Ajouter une activité ${label.toLowerCase()}`}
                aria-expanded={formAt === day}
                className="-mr-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink transition-transform active:scale-90"
              >
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-full transition-transform ${
                    formAt === day ? "rotate-45 bg-ink text-white" : "bg-tan"
                  }`}
                >
                  <Plus size={18} strokeWidth={3} />
                </span>
              </button>
            </div>
            {formAt === day && <div className="mb-3 mt-1">{form}</div>}
            {dayEvents.length === 0 ? (
              <p className="text-[14px] text-meta">Repos</p>
            ) : (
              <ul className="divide-y divide-hair">
                {dayEvents.map((event) => (
                  <li key={event.id} className="flex min-h-[60px] items-center gap-3 py-1.5">
                    <Illu nom={illuEvenement(event)} taille={42} />
                    <div className="min-w-0 flex-1">
                      <p className="ed-value text-[18px] leading-[1.05] text-ink">{eventLabel(event)}</p>
                      <p className="mt-1 text-[13px] text-meta">
                        {formatTime(event.event_time)} · {formatDuration(event.duration_minutes)}
                      </p>
                    </div>
                    {aRetirer === event.id ? (
                      <span className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setARetirer(null)}
                          className="min-h-11 px-2 text-[14px] font-semibold text-meta"
                        >
                          Garder
                        </button>
                        <EdButton
                          variant="red"
                          onClick={() => remove(event.id)}
                          disabled={isPending}
                          className="!px-3.5 !py-2 !text-[16px]"
                        >
                          Retirer
                        </EdButton>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setARetirer(event.id)}
                        aria-label={`Retirer ${eventLabel(event)}, ${label.toLowerCase()}`}
                        className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-meta transition-colors active:bg-tan"
                      >
                        <TrashIcon size={19} />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
