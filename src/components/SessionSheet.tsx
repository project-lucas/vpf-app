"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Fiche de training d'une séance : toujours visible (pas derrière un bouton),
 * cliquable pour l'ouvrir en plein écran et pouvoir zoomer/faire défiler.
 *
 * L'ordre fiche/vidéo dépend du pôle et est décidé par l'appelant
 * (SessionCard) : physique = fiche au-dessus, technique = fiche en dessous.
 */
export function SessionSheet({ url, sessionName }: { url: string; sessionName: string }) {
  const [zoomed, setZoomed] = useState(false);
  // le pinch-to-zoom natif est désactivé (viewport maximumScale: 1) : le zoom
  // est donc explicite — plein écran ajusté, puis taille réelle défilable
  const [full, setFull] = useState(false);
  // le portal n'existe qu'après montage client (pas de document côté serveur)
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!zoomed) return;
    setFull(false);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setZoomed(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [zoomed]);

  return (
    <>
      <button
        type="button"
        onClick={() => setZoomed(true)}
        aria-label={`Agrandir la fiche : ${sessionName}`}
        className="group block w-full cursor-zoom-in ed-carte p-1.5 text-left"
      >
        <span className="relative block overflow-hidden rounded-[15px] bg-paper">
          {/* eslint-disable-next-line @next/next/no-img-element -- URL Supabase externe */}
          <img
            src={url}
            alt={`Fiche de training — ${sessionName}`}
            loading="lazy"
            decoding="async"
            className="block w-full object-contain transition-transform duration-200 group-hover:scale-[1.01]"
          />
          <span className="absolute bottom-2 right-2 rounded-lg bg-ink/85 px-2.5 py-1 text-[13px] font-semibold text-white">
            Agrandir la fiche
          </span>
        </span>
      </button>

      {zoomed &&
        mounted &&
        createPortal(
          <div className="fixed inset-0 z-50 bg-[#0a1230]/95">
            {/* ajusté par défaut ; au clic l'image passe en taille réelle et
                l'overlay défile (le vrai « zoom », pinch-to-zoom étant bloqué) */}
            <div className={`h-full w-full p-3 ${full ? "overflow-auto" : "overflow-hidden"}`}>
              <button
                type="button"
                onClick={() => setFull((v) => !v)}
                aria-label={full ? "Réduire la fiche" : "Zoomer dans la fiche"}
                className={`flex ${full ? "" : "h-full w-full items-center justify-center"} ${
                  full ? "cursor-zoom-out" : "cursor-zoom-in"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- URL Supabase externe */}
                <img
                  src={url}
                  alt={`Fiche de training — ${sessionName}`}
                  className={full ? "max-w-none" : "max-h-full max-w-full object-contain"}
                />
              </button>
            </div>
            <p className="pointer-events-none absolute bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-black/50 px-3 py-1.5 text-[13px] font-semibold text-white">
              {full ? "Toucher l'image pour réduire" : "Toucher l'image pour zoomer"}
            </p>
            <button
              type="button"
              onClick={() => setZoomed(false)}
              aria-label="Fermer la fiche"
              autoFocus
              className="absolute right-3 top-[calc(env(safe-area-inset-top)+12px)] flex h-12 w-12 items-center justify-center rounded-full bg-white text-ink"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              >
                <path d="M5 5l10 10M15 5L5 15" />
              </svg>
            </button>
          </div>,
          document.body
        )}
    </>
  );
}
