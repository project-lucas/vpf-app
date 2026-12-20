"use client";

import { useEffect, useState } from "react";
import { SquarePlus, Upload, X } from "lucide-react";
import { Illu } from "@/components/jeu/Illu";
import { usePlaceBandeau } from "./usePlaceBandeau";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "vpf-install-dismissed";
// Refus = report, pas abandon : sans installation, pas de notifications push
// (surtout sur iPhone), donc on re-propose après quelques jours.
const SNOOZE_MS = 3 * 24 * 60 * 60 * 1000;

function isSnoozed(): boolean {
  const raw = localStorage.getItem(DISMISS_KEY);
  if (!raw) return false;
  const ts = Number(raw);
  // Ancienne valeur "1" (refus définitif d'avant le snooze) : on re-propose.
  if (!Number.isFinite(ts)) return false;
  return Date.now() - ts < SNOOZE_MS;
}

/**
 * Invite d'installation PWA.
 * - Android/Chrome : capte `beforeinstallprompt` et déclenche l'installation native.
 * - iPhone/iPad : Safari n'a ni `beforeinstallprompt` ni l'API Notification tant
 *   que l'app n'est pas sur l'écran d'accueil — on affiche les étapes manuelles,
 *   sinon le joueur ne peut jamais activer les rappels push.
 * Masquée en mode installé ; un refus la reporte de quelques jours.
 */
export function InstallPrompt() {
  const place = usePlaceBandeau();
  const [evt, setEvt] = useState<BeforeInstallPromptEvent | null>(null);
  const [mode, setMode] = useState<"hidden" | "native" | "ios">("hidden");

  useEffect(() => {
    if (isSnoozed()) return;
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      ("standalone" in navigator &&
        (navigator as { standalone?: boolean }).standalone === true);
    if (isStandalone) return;

    const isIos =
      /iphone|ipad|ipod/i.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (isIos) {
      setMode("ios");
      return;
    }

    const handler = (e: Event) => {
      e.preventDefault();
      setEvt(e as BeforeInstallPromptEvent);
      setMode("native");
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  function dismiss() {
    setMode("hidden");
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
  }

  async function install() {
    if (!evt) return;
    await evt.prompt();
    dismiss();
  }

  if (mode === "hidden" || !place) return null;

  if (mode === "native" && !evt) return null;

  return (
    <div className={`animate-slide-down fixed inset-x-4 ${place} z-40 mx-auto max-w-md`}>
      <div className="ed-carte flex items-start gap-3 p-3.5">
        <Illu nom="carte" taille={52} />
        <div className="min-w-0 flex-1">
          <p className="ed-value text-[19px] text-ink">Installe l&apos;app</p>
          {mode === "ios" ? (
            <p className="mt-1 text-[14px] leading-relaxed text-meta">
              Appuie sur <Upload size={15} className="-mt-0.5 inline" aria-hidden />{" "}
              <strong className="text-ink">Partager</strong>, puis{" "}
              <SquarePlus size={15} className="-mt-0.5 inline" aria-hidden />{" "}
              <strong className="text-ink">Sur l&apos;écran d&apos;accueil</strong>. Ouvre-la de là
              pour recevoir tes rappels.
            </p>
          ) : (
            <>
              <p className="mt-1 text-[14px] leading-snug text-meta">
                Elle s&apos;ouvre d&apos;un tap et t&apos;envoie tes rappels.
              </p>
              <button type="button" onClick={install} className="ed-btn ed-btn-rouge mt-2.5 !px-4 !py-2 !text-[17px]">
                Installer
              </button>
            </>
          )}
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Plus tard"
          className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-meta"
        >
          <X size={20} />
        </button>
      </div>
    </div>
  );
}
