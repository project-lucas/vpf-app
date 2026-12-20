"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { markSessionCompletion, saveChallengeScore } from "@/app/actions/player";
import { XP_VALUES } from "@/lib/gamification";
import { tapFeedback } from "@/lib/feedback";
import { AXE } from "@/lib/jeu/axes";
import { CheckIcon, ChevronLeftIcon, PlayIcon } from "@/components/icons";
import { EdField, EdTextarea } from "@/components/editorial/forms";
import { Illu } from "@/components/jeu/Illu";
import { useJeu } from "@/components/jeu/Jeu";
import { SessionSheet } from "@/components/SessionSheet";
import { YouTubeEmbed } from "@/components/YouTubeEmbed";
import type { SeanceJoueur } from "./ProgrammeView";
import { verrouillerDefilement } from "@/lib/defilement";

/**
 * Une séance en plein écran : la vidéo en tête, les exercices à dérouler, et un
 * seul gros bouton en pied. Le valider crée la réalisation (`session_completions`) :
 * sans elle, ni commentaire, ni score, ni XP, ni suivi côté coach.
 */
export function SeanceOuverte({
  seance,
  jour,
  progression,
  onFermer,
}: {
  seance: SeanceJoueur;
  jour: string;
  progression: { faites: number; total: number };
  onFermer: () => void;
}) {
  const { session, completion } = seance;
  const axe = AXE[seance.axe];
  const { feter } = useJeu();
  const [enCours, demarrer] = useTransition();
  const [video, setVideo] = useState(false);
  const [coches, setCoches] = useState<number[]>([]);
  const [score, setScore] = useState(completion?.challenge_score?.toString() ?? "");
  const [mot, setMot] = useState(completion?.comment ?? "");
  const [erreur, setErreur] = useState("");
  const [enregistre, setEnregistre] = useState(false);
  const faite = completion?.status === "done";

  // ?? : tolère une base pas encore migrée (colonnes absentes)
  const exercices = session.exercises ?? [];
  const fiche = session.sheet_url ?? "";
  // Physique : la fiche est le support principal, elle passe AVANT la vidéo.
  const ficheDabord = session.pole === "physique" && Boolean(fiche);

  const panneau = useRef<HTMLDivElement>(null);
  const [monte, setMonte] = useState(false);
  useEffect(() => setMonte(true), []);
  const fermerRef = useRef(onFermer);
  fermerRef.current = onFermer;
  useEffect(() => {
    if (!monte) return;
    const declencheur = document.activeElement as HTMLElement | null;
    const liberer = verrouillerDefilement();
    panneau.current?.focus({ preventScroll: true });
    const clavier = (e: KeyboardEvent) => e.key === "Escape" && fermerRef.current();
    document.addEventListener("keydown", clavier);
    return () => {
      liberer();
      document.removeEventListener("keydown", clavier);
      declencheur?.focus?.({ preventScroll: true });
    };
  }, [monte]);

  // borné au max du challenge : la saisie clavier peut dépasser l'attribut max
  const scoreLu = () => {
    const n = Number(score);
    return score.trim() === "" || Number.isNaN(n)
      ? null
      : Math.min(session.challenge?.maxScore ?? 999, Math.max(0, Math.round(n)));
  };

  function terminer() {
    setErreur("");
    demarrer(async () => {
      const r = await markSessionCompletion(seance.id, "done", mot);
      if (!r.ok) return setErreur(r.error);
      const note = session.challenge ? scoreLu() : null;
      if (session.challenge && note !== (completion?.challenge_score ?? null)) {
        const s = await saveChallengeScore(seance.id, note);
        if (!s.ok) return setErreur(s.error);
      }
      if (faite) {
        setEnregistre(true);
        return;
      }
      onFermer();
      feter({
        illu: seance.illu,
        surtitre: "Séance terminée",
        titre: session.name,
        xp: XP_VALUES.sessionDone,
        axe: seance.axe,
        lignes: [
          { illu: "sablier", texte: `${session.duration_minutes} min de travail` },
          ...(note !== null && session.challenge
            ? [{ illu: "challenges", texte: `Challenge : ${note}/${session.challenge.maxScore}` }]
            : []),
          ...seance.sous.slice(0, 2).map((s) => ({ illu: s.illu, texte: `${s.label} en hausse` })),
          {
            illu: "programme",
            texte: `${Math.min(progression.total, progression.faites + 1)}/${progression.total} séances du programme`,
          },
        ].slice(0, 4),
      });
    });
  }

  function pasFaite() {
    setErreur("");
    demarrer(async () => {
      const r = await markSessionCompletion(seance.id, "not_done", mot);
      if (!r.ok) return setErreur(r.error);
      onFermer();
    });
  }

  if (!monte) return null;

  const blocFiche = fiche ? <SessionSheet url={fiche} sessionName={session.name} /> : null;

  return createPortal(
    <div
      ref={panneau}
      role="dialog"
      aria-modal="true"
      aria-label={session.name}
      tabIndex={-1}
      className="ed animate-rise fixed inset-0 z-[45] flex flex-col bg-paper focus:outline-none"
    >
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {/* Tête navy : la vidéo, ou l'illustration quand il n'y en a pas */}
        <div className="ed-nuit !rounded-none pt-[env(safe-area-inset-top)]">
          <div className="mx-auto max-w-3xl px-4 pb-5 pt-3">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={onFermer}
                className="-ml-2 flex h-11 items-center gap-1 pr-3 text-[15px] font-semibold text-white"
              >
                <ChevronLeftIcon size={24} /> Programme
              </button>
              {faite ? (
                <span className="ed-tag !bg-warm">
                  <span className="text-ink">Faite</span>
                </span>
              ) : (
                <span className="ed-value text-[20px] text-warm">+{XP_VALUES.sessionDone} XP</span>
              )}
            </div>

            {session.youtube_url ? (
              <div className="mt-2">
                {video ? (
                  <>
                    <YouTubeEmbed url={session.youtube_url} title={session.name} />
                    {/* Si YouTube refuse le lecteur intégré (PWA installée, réseau
                        filtré…), la vidéo reste accessible autrement. */}
                    <a
                      href={session.youtube_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 flex min-h-11 items-center justify-center text-[13px] text-white/80 underline underline-offset-4"
                    >
                      La vidéo ne se lance pas ? Ouvrir dans YouTube
                    </a>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setVideo(true)}
                    aria-label="Lire la vidéo"
                    className="relative flex aspect-video max-h-64 w-full items-center justify-center overflow-hidden rounded-[18px] border-2 border-white/15 bg-white/5"
                  >
                    <Illu nom={seance.illu} taille={170} className="opacity-90" priority />
                    <span className="absolute flex h-[72px] w-[72px] items-center justify-center rounded-full bg-orange text-white shadow-[0_5px_0_var(--color-rouge-bord)]">
                      <PlayIcon size={32} />
                    </span>
                  </button>
                )}
              </div>
            ) : (
              <div className="flex justify-center">
                <Illu nom={seance.illu} taille={150} priority />
              </div>
            )}
          </div>
        </div>

        <div className="mx-auto max-w-3xl space-y-6 px-4 pb-8 pt-5">
          <div>
            <h1 className="ed-display text-[36px]">{session.name}</h1>
            {session.subtitle && <p className="mt-1.5 text-[15px] text-meta">{session.subtitle}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="ed-tag" style={{ background: axe.couleur }}>
                <span>{axe.label}</span>
              </span>
              {jour && (
                <span className="ed-tag">
                  <span>{jour}</span>
                </span>
              )}
              <span className="ed-tag !bg-tan">
                <span className="text-ink">{session.duration_minutes} min</span>
              </span>
              {session.equipment && (
                <span className="ed-tag !bg-tan">
                  <span className="text-ink">{session.equipment}</span>
                </span>
              )}
            </div>
          </div>

          {ficheDabord && blocFiche}
          {session.intro && <p className="text-[16px] leading-relaxed">{session.intro}</p>}

          {exercices.length > 0 && (
            <section>
              <div className="flex items-baseline justify-between">
                <h2 className="ed-display text-[22px]">Les exercices</h2>
                <span className="text-[13px] font-semibold text-meta">
                  {coches.length}/{exercices.length}
                </span>
              </div>
              <ol className="mt-1 divide-y divide-hair">
                {exercices.map((ex) => {
                  const ok = coches.includes(ex.order);
                  return (
                    <li key={ex.order}>
                      <button
                        type="button"
                        aria-pressed={ok}
                        onClick={() => {
                          tapFeedback();
                          setCoches((c) => (ok ? c.filter((o) => o !== ex.order) : [...c, ex.order]));
                        }}
                        className="flex w-full items-start gap-3.5 py-3.5 text-left"
                      >
                        <span
                          className={`ed-value flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 text-[21px] ${
                            ok ? "text-white" : "bg-card"
                          }`}
                          style={
                            ok
                              ? { background: axe.couleur, borderColor: axe.couleur }
                              : { borderColor: "var(--color-bord)", color: axe.encre }
                          }
                        >
                          {ok ? <CheckIcon size={22} strokeWidth={3} className="animate-pop" /> : ex.order}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline justify-between gap-3">
                            <span className={`ed-value text-[20px] leading-[1.05] ${ok ? "text-meta" : ""}`}>
                              {ex.title}
                            </span>
                            <span className="shrink-0 text-[13px] font-semibold text-meta">
                              {ex.durationMinutes} min
                            </span>
                          </span>
                          {ex.tag && (
                            <span className="mt-1 block text-[13px] font-semibold text-or-encre">
                              {ex.tag === "ARME" ? "L'arme de ton poste" : ex.tag}
                            </span>
                          )}
                          <span className="mt-1 block text-[14px] leading-relaxed text-meta">
                            {ex.description}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </section>
          )}

          {!ficheDabord && blocFiche}

          {session.challenge && (
            <section className="ed-nuit relative overflow-hidden px-4 py-4">
              <div className="flex items-start gap-3">
                <Illu nom="challenges" taille={64} />
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-warm">
                    Challenge noté
                    {session.challenge.durationMinutes ? ` · ${session.challenge.durationMinutes} min` : ""}
                  </p>
                  <p className="ed-value mt-0.5 text-[23px]">{session.challenge.title}</p>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-white/80">
                    {session.challenge.description}
                  </p>
                </div>
              </div>
              <label className="mt-3 flex items-center justify-end gap-2.5 text-[15px] font-semibold">
                Mon score
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={session.challenge.maxScore}
                  value={score}
                  onChange={(e) => setScore(e.target.value)}
                  className="ed-value h-12 w-20 rounded-xl border-2 border-white/30 bg-white/10 text-center text-[24px] text-white outline-none focus:border-warm"
                />
                <span className="ed-value text-[22px] text-white/70">/ {session.challenge.maxScore}</span>
              </label>
            </section>
          )}

          <EdField label="Un mot pour ton coach (facultatif)">
            <EdTextarea
              value={mot}
              maxLength={500}
              rows={2}
              onChange={(e) => {
                setMot(e.target.value);
                setEnregistre(false);
              }}
              placeholder="Comment ça s'est passé ?"
            />
          </EdField>

          <button
            type="button"
            onClick={pasFaite}
            disabled={enCours}
            className="mx-auto flex min-h-11 items-center text-[14px] font-semibold text-meta underline decoration-bord decoration-2 underline-offset-4"
          >
            {faite ? "Remettre à faire" : "Je ne l'ai pas faite"}
          </button>
        </div>
      </div>

      <div className="border-t-2 border-bord bg-card px-4 pb-[calc(env(safe-area-inset-bottom)+14px)] pt-3">
        <div className="mx-auto max-w-3xl">
          {erreur && (
            <p role="alert" className="mb-2 text-center text-[14px] font-semibold text-danger">
              {erreur}
            </p>
          )}
          <button
            type="button"
            onClick={terminer}
            disabled={enCours}
            className={`ed-btn w-full !py-4 !text-[22px] ${faite ? "" : "ed-btn-rouge"}`}
          >
            {enCours
              ? "Un instant…"
              : faite
                ? enregistre
                  ? "C'est enregistré"
                  : "Enregistrer mes notes"
                : "Séance terminée"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
