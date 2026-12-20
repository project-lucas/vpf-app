"use client";

import { useEffect, useRef, useState } from "react";
import { EdButton } from "@/components/editorial/forms";

/** Un bip court, sans fichier son. Le contexte naît d'un toucher (iOS). */
function bip(ctx: AudioContext | null, frequence: number, duree = 0.12) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.value = frequence;
  gain.gain.setValueAtTime(0.25, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duree);
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + duree);
}

const affiche = (s: number) =>
  s >= 60 ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : String(Math.floor(s));

type Phase = "pret" | "compte" | "court" | "fini";

/**
 * Le chrono du challenge : 3, 2, 1, puis un compte à rebours (pompes en une
 * minute) ou un chronomètre qui remplit le score tout seul (gainage).
 */
export function Chrono({
  rebours,
  onTemps,
}: {
  /** durée de l'épreuve ; absent = chronomètre libre */
  rebours?: number;
  onTemps?: (secondes: number) => void;
}) {
  const [phase, setPhase] = useState<Phase>("pret");
  const [valeur, setValeur] = useState(3);
  const depart = useRef(0);
  const audio = useRef<AudioContext | null>(null);

  useEffect(
    () => () => {
      void audio.current?.close().catch(() => {});
    },
    []
  );

  useEffect(() => {
    if (phase !== "compte" && phase !== "court") return;
    const duree = phase === "compte" ? 3 : rebours;
    let dernier = -1;
    const id = setInterval(() => {
      const ecoule = (performance.now() - depart.current) / 1000;
      if (duree === undefined) {
        setValeur(ecoule);
        return;
      }
      const reste = Math.max(0, Math.ceil(duree - ecoule));
      if (reste !== dernier) {
        dernier = reste;
        setValeur(reste);
        if (reste > 0 && reste <= 3) bip(audio.current, 660);
      }
      if (reste > 0) return;
      if (phase === "compte") {
        bip(audio.current, 990, 0.4);
        depart.current = performance.now();
        setValeur(rebours ?? 0);
        setPhase("court");
      } else {
        bip(audio.current, 990, 0.8);
        navigator.vibrate?.([200, 80, 200]);
        setPhase("fini");
      }
    }, 100);
    return () => clearInterval(id);
  }, [phase, rebours]);

  // l'écran reste allumé pendant l'effort (sans effet si non pris en charge)
  useEffect(() => {
    if (phase !== "compte" && phase !== "court") return;
    let verrou: { release: () => Promise<void> } | null = null;
    let parti = false;
    const nav = navigator as Navigator & {
      wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> };
    };
    void nav.wakeLock
      ?.request("screen")
      .then((v) => (parti ? v.release() : void (verrou = v)))
      .catch(() => {});
    return () => {
      parti = true;
      void verrou?.release().catch(() => {});
    };
  }, [phase]);

  function lancer() {
    try {
      audio.current ??= new AudioContext();
      void audio.current.resume();
    } catch {
      /* pas de son : le chrono marche quand même */
    }
    depart.current = performance.now();
    setValeur(3);
    setPhase("compte");
  }

  function arreter() {
    if (phase === "court" && rebours === undefined) {
      const s = Math.max(1, Math.floor((performance.now() - depart.current) / 1000));
      setValeur(s);
      setPhase("fini");
      onTemps?.(s);
      return;
    }
    setPhase("pret");
  }

  if (phase === "pret") {
    return (
      <EdButton full onClick={lancer}>
        {rebours ? `Lancer le chrono (${affiche(rebours)})` : "Lancer le chronomètre"}
      </EdButton>
    );
  }

  return (
    <div className="ed-nuit flex flex-col items-center px-5 py-5 text-center">
      <p className="text-[14px] font-semibold text-white/80" aria-live="polite">
        {phase === "compte" ? "En position" : phase === "court" ? "C'est parti" : "Terminé"}
      </p>
      <p
        className={`ed-display mt-2 text-[92px] tabular-nums ${phase === "court" && rebours && valeur <= 5 ? "text-[#ff6b75]" : "text-white"}`}
      >
        {phase === "fini" && rebours ? "Stop" : affiche(valeur)}
      </p>
      <button
        type="button"
        onClick={phase === "fini" ? lancer : arreter}
        className="mt-3 min-h-11 px-4 text-[15px] font-semibold text-white underline decoration-white/40 decoration-2 underline-offset-4"
      >
        {phase === "fini" ? "Recommencer" : phase === "court" && !rebours ? "J'arrête là" : "Annuler"}
      </button>
    </div>
  );
}
