"use client";

import { useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { WEEKDAY_LABELS } from "@/lib/constants";
import { AXE, type AxeKey, type SousAxe } from "@/lib/jeu/axes";
import { XP_VALUES } from "@/lib/gamification";
import { tapFeedback } from "@/lib/feedback";
import { CheckIcon, PlayIcon } from "@/components/icons";
import { Barre, EnTete } from "@/components/editorial/primitives";
import { Illu } from "@/components/jeu/Illu";
import { SeanceOuverte } from "./SeanceOuverte";
import type { SessionAssignmentWithSession, SessionPole } from "@/lib/types";

/** Une affectation et ce qu'elle travaille (calculé côté serveur). */
export interface SeanceJoueur extends SessionAssignmentWithSession {
  axe: AxeKey;
  illu: string;
  sous: SousAxe[];
}

const NOM_POLE: Record<SessionPole, string> = {
  basket: "Basket",
  physique: "Physique",
  routine: "Routine",
};
const POLES: SessionPole[] = ["basket", "physique", "routine"];

export const estFaite = (s: SessionAssignmentWithSession) => s.completion?.status === "done";

/**
 * Le programme du joueur : la séance du jour en grand, puis tout ce qui vient,
 * rangé par jour à partir d'aujourd'hui (migration 0035). Une séance se coche
 * une fois pour toutes : le jour la range, il ne la fait pas revenir chaque
 * semaine. Ouvrir une séance change l'adresse (?seance=…) : le bouton retour du
 * téléphone la referme.
 */
export function ProgrammeView({
  seances,
  notes,
  coach,
  todayWeekday,
  initialDay,
}: {
  seances: SeanceJoueur[];
  notes: { pole: SessionPole; content: string }[];
  /** « Lucas P. » — vide sans référent */
  coach: string;
  /** jour courant (heure de Paris), calculé par le serveur */
  todayWeekday: number;
  /** jour demandé par un lien (?jour=3, notification, planning) */
  initialDay?: number;
}) {
  const [filtre, setFiltre] = useState<SessionPole | "tout">("tout");
  const params = useSearchParams();
  const ouverte = seances.find((s) => s.id === params.get("seance")) ?? null;

  // ouverte depuis la liste : fermer = reculer ; arrivée par un lien : on reste
  const ouverteIci = useRef(false);
  function ouvrir(id: string) {
    tapFeedback();
    ouverteIci.current = true;
    window.history.pushState(null, "", `/seances?seance=${id}`);
  }
  function fermer() {
    if (ouverteIci.current) window.history.back();
    else window.history.replaceState(null, "", "/seances");
    ouverteIci.current = false;
  }

  const faites = seances.filter(estFaite);
  const depart = initialDay ?? todayWeekday;
  const rang = (s: SeanceJoueur) => ((s.weekday ?? 1) - depart + 7) % 7;
  const visibles = seances.filter((s) => filtre === "tout" || s.session.pole === filtre);
  const aFaire = visibles
    .filter((s) => !estFaite(s))
    .sort((a, b) => rang(a) - rang(b) || a.order_index - b.order_index);
  const vedette = aFaire[0];
  const reste = aFaire.slice(1);
  const visiblesFaites = visibles.filter(estFaite);
  const notesVisibles = notes.filter(
    (n) =>
      n.content.trim() &&
      (filtre === "tout" || n.pole === filtre) &&
      seances.some((s) => s.session.pole === n.pole)
  );

  const nomJour = (jour: number | null) =>
    jour === null
      ? ""
      : jour === todayWeekday
        ? "Aujourd'hui"
        : jour === (todayWeekday % 7) + 1
          ? "Demain"
          : WEEKDAY_LABELS[jour - 1];

  if (seances.length === 0) {
    return (
      <div>
        <EnTete titre="Mon programme" />
        <div className="flex flex-col items-center py-10 text-center">
          <Illu nom="programme" taille={150} />
          <p className="ed-display mt-4 text-[30px]">Il arrive</p>
          <p className="mt-2 max-w-[19rem] text-[15px] leading-relaxed text-meta">
            {coach ? `${coach} prépare` : "Ton coach prépare"} tes séances. Elles apparaîtront ici
            dès qu&apos;elles sont prêtes.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <EnTete titre="Mon programme">{coach && `Préparé par ${coach}`}</EnTete>
        <div className="mt-4 flex items-center gap-3">
          <Barre valeur={faites.length} max={seances.length} hauteur={12} label="Séances faites" />
          <span className="ed-value shrink-0 text-[19px]">
            {faites.length}/{seances.length}
            <span className="text-meta"> séances</span>
          </span>
        </div>
      </div>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-5 scrollbar-none" role="group" aria-label="Filtrer">
        {(["tout", ...POLES.filter((p) => seances.some((s) => s.session.pole === p))] as const).map((p) => {
          const actif = filtre === p;
          return (
            <button
              key={p}
              type="button"
              aria-pressed={actif}
              onClick={() => {
                tapFeedback();
                setFiltre(p);
              }}
              className={`ed-value h-11 shrink-0 -skew-x-[11deg] rounded-[7px] border-2 px-4 text-[18px] transition-colors ${
                actif ? "border-ink bg-ink text-white" : "border-bord bg-card text-meta"
              }`}
            >
              <span className="block skew-x-[11deg]">{p === "tout" ? "Tout" : NOM_POLE[p]}</span>
            </button>
          );
        })}
      </div>

      {vedette ? (
        <button
          type="button"
          onClick={() => ouvrir(vedette.id)}
          className="ed-nuit relative block w-full overflow-hidden px-5 pb-5 pt-4 text-left transition-transform active:scale-[0.985]"
        >
          <Illu nom={vedette.illu} taille={158} className="absolute -right-6 -top-1" priority />
          <span className="relative block max-w-[66%]">
            <span className="ed-tag" style={{ background: AXE[vedette.axe].couleur }}>
              <span>{nomJour(vedette.weekday)}</span>
            </span>
            <span className="ed-display mt-3 block text-[34px] text-white">{vedette.session.name}</span>
            <span className="mt-2 block text-[14px] text-white/75">
              {NOM_POLE[vedette.session.pole]} · {vedette.session.duration_minutes} min
              {vedette.session.equipment ? ` · ${vedette.session.equipment}` : ""}
            </span>
          </span>
          <span className="relative mt-4 flex items-center justify-between">
            <span className="ed-btn ed-btn-rouge">
              <PlayIcon size={18} /> Commencer
            </span>
            <span className="ed-value text-[24px] text-warm">+{XP_VALUES.sessionDone} XP</span>
          </span>
        </button>
      ) : (
        <div className="ed-nuit flex items-center gap-4 px-5 py-4">
          <Illu nom="trophee" taille={92} />
          <div>
            <p className="ed-display text-[28px] text-white">Tout est fait</p>
            <p className="mt-1.5 text-[14px] leading-snug text-white/80">
              {filtre === "tout"
                ? "Programme bouclé. Ton coach va te préparer la suite."
                : `Plus rien en ${NOM_POLE[filtre].toLowerCase()}. Bien joué.`}
            </p>
          </div>
        </div>
      )}

      {notesVisibles.length > 0 && (
        <section className="rounded-[22px] bg-card px-4 py-3.5">
          <p className="text-[13px] font-semibold text-meta">Message de {coach || "ton coach"}</p>
          {notesVisibles.map((n) => (
            <p key={n.pole} className="mt-1.5 whitespace-pre-line text-[15px] leading-relaxed">
              {notesVisibles.length > 1 && <b>{NOM_POLE[n.pole]} : </b>}
              {n.content}
            </p>
          ))}
        </section>
      )}

      {reste.length > 0 && (
        <section>
          <h2 className="ed-display text-[22px]">Ensuite</h2>
          <ul className="mt-1 divide-y divide-hair">
            {reste.map((s) => (
              <LigneSeance key={s.id} s={s} jour={nomJour(s.weekday)} onOuvrir={() => ouvrir(s.id)} />
            ))}
          </ul>
        </section>
      )}

      {visiblesFaites.length > 0 && (
        <section>
          <h2 className="ed-display text-[22px]">Déjà faites</h2>
          <ul className="mt-1 divide-y divide-hair">
            {visiblesFaites.map((s) => (
              <LigneSeance
                key={s.id}
                s={s}
                jour={
                  s.completion?.challenge_score != null && s.session.challenge
                    ? `Challenge ${s.completion.challenge_score}/${s.session.challenge.maxScore}`
                    : "Faite"
                }
                onOuvrir={() => ouvrir(s.id)}
              />
            ))}
          </ul>
        </section>
      )}

      {ouverte && (
        <SeanceOuverte
          key={ouverte.id}
          seance={ouverte}
          jour={nomJour(ouverte.weekday)}
          progression={{ faites: faites.length, total: seances.length }}
          onFermer={fermer}
        />
      )}
    </div>
  );
}

function LigneSeance({ s, jour, onOuvrir }: { s: SeanceJoueur; jour: string; onOuvrir: () => void }) {
  const faite = estFaite(s);
  return (
    <li>
      <button
        type="button"
        onClick={onOuvrir}
        className="flex min-h-[72px] w-full items-center gap-3 py-2 text-left"
      >
        <Illu nom={s.illu} taille={52} className={faite ? "opacity-50" : ""} />
        <span className="min-w-0 flex-1">
          <span className={`ed-value block text-[20px] leading-[1.05] ${faite ? "text-meta" : "text-ink"}`}>
            {s.session.name}
          </span>
          <span className="mt-1 block text-[13px] text-meta">
            <b className="font-semibold" style={{ color: faite ? undefined : AXE[s.axe].encre }}>
              {jour}
            </b>{" "}
            · {NOM_POLE[s.session.pole]} · {s.session.duration_minutes} min
          </span>
        </span>
        {faite ? (
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white"
            style={{ background: AXE[s.axe].couleur }}
          >
            <CheckIcon size={18} strokeWidth={3} />
          </span>
        ) : (
          <span className="ed-value shrink-0 text-[18px] text-or-encre">+{XP_VALUES.sessionDone}</span>
        )}
      </button>
    </li>
  );
}
