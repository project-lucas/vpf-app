"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { levelIllu, levelTitle, xpState, type XpState } from "@/lib/gamification";
import { AXE, AXES, type AxeKey } from "@/lib/jeu/axes";
import { palierSerie } from "@/lib/jeu/serie";
import { perfectWeekFeedback, recordBeatenFeedback } from "@/lib/feedback";
import { Confetti } from "@/components/Confetti";
import { Illu } from "./Illu";
import { Ballon } from "./Ballon";
import { verrouillerDefilement } from "@/lib/defilement";

/** Un moment fort : il prend tout l'écran, un à la fois. */
export interface Fete {
  illu?: string;
  /** jours de série : montre le ballon animé au lieu d'une illustration */
  ballon?: number;
  surtitre: string;
  titre: string;
  phrase?: string;
  xp?: number;
  /** récapitulatif sous le gros chiffre : une illustration, un fait */
  lignes?: { illu: string; texte: string }[];
  bouton?: string;
  /** appelé quand la fête s'affiche vraiment, pas quand elle entre dans la file */
  vue?: () => void;
  /** une fête du même genre encore en attente est remplacée par la nouvelle */
  genre?: string;
  /** le domaine qui reçoit `xp` : à la fermeture, l'XP s'envole à sa couleur */
  axe?: AxeKey | "or";
}

interface JeuContexte {
  xp: XpState;
  serie: number;
  serieFaite: boolean;
  /** « +N XP » s'envole de `origine` vers la barre, à la couleur du domaine. */
  gagner: (xp: number, axe: AxeKey | "or", origine?: Element | DOMRect | null) => void;
  /** Le même envol, pour une XP que la barre compte déjà (après un plein écran). */
  montrer: (xp: number, axe: AxeKey | "or", origine?: Element | DOMRect | null) => void;
  /** Le serveur a refusé : on rend l'XP affichée en avance. */
  annuler: (xp: number) => void;
  feter: (fete: Fete) => void;
}

const Contexte = createContext<JeuContexte | null>(null);

const REPLI: JeuContexte = {
  xp: xpState(0),
  serie: 0,
  serieFaite: false,
  gagner: () => {},
  montrer: () => {},
  annuler: () => {},
  feter: () => {},
};

/** Hors de la coque joueur (aperçu staff), le jeu se tait. */
export const useJeu = () => useContext(Contexte) ?? REPLI;

interface Vol {
  id: number;
  xp: number;
  couleur: string;
  /** le dessin du domaine qui reçoit l'XP */
  illu: string | null;
  /** « Physique » : ce qui s'écrit au-dessus de l'onglet Ma carte à l'arrivée */
  domaine: string | null;
  /** la barre a déjà ce gain : on ne montre que l'envol */
  muet: boolean;
  x: number;
  y: number;
}

/**
 * Le compte provisoire de la barre. Deux horloges se croisent : la pastille met
 * 0,8 s à arriver, la réponse du serveur plus ou moins. `avance` = XP arrivée
 * dans la barre mais pas encore dans le total serveur ; `retenu` = l'inverse
 * (le serveur a répondu avant la pastille) ; `perdu` = gain refusé en plein vol.
 */
interface Compte {
  enVol: number;
  avance: number;
  retenu: number;
  perdu: number;
}
const COMPTE_VIDE: Compte = { enVol: 0, avance: 0, retenu: 0, perdu: 0 };

function compter(
  c: Compte,
  a: { type: "decoller" | "atterrir" | "annuler" | "serveur"; xp: number }
): Compte {
  switch (a.type) {
    case "decoller":
      return { ...c, enVol: c.enVol + a.xp };
    case "atterrir": {
      const perdu = Math.min(c.perdu, a.xp);
      const retenu = Math.min(c.retenu, a.xp - perdu);
      return {
        enVol: Math.max(0, c.enVol - a.xp),
        perdu: c.perdu - perdu,
        retenu: c.retenu - retenu,
        avance: c.avance + a.xp - perdu - retenu,
      };
    }
    case "annuler": {
      const avance = Math.min(c.avance, a.xp);
      return { ...c, avance: c.avance - avance, perdu: Math.min(c.enVol, c.perdu + a.xp - avance) };
    }
    case "serveur": {
      if (a.xp <= 0) return c;
      const avance = Math.min(c.avance, a.xp);
      const retenu = Math.max(0, Math.min(a.xp - avance, c.enVol - c.retenu - c.perdu));
      return { ...c, avance: c.avance - avance, retenu: c.retenu + retenu };
    }
  }
}

const CIBLE_ID = "jeu-barre-xp";
/** l'onglet Ma carte de la barre du bas : les orbes du domaine y arrivent */
export const ONGLET_CARTE_ID = "jeu-onglet-carte";

function lire(cle: string): number | null {
  try {
    const v = localStorage.getItem(cle);
    return v === null ? null : Number(v);
  } catch {
    return null;
  }
}
function ecrire(cle: string, v: number) {
  try {
    localStorage.setItem(cle, String(v));
  } catch {
    // stockage coupé (navigation privée) : la fête se rejouera, sans gravité
  }
}

/** Les niveaux des domaines déjà fêtés sur cet appareil. */
function lireDomaines(cle: string): Partial<Record<AxeKey, number>> | null {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(cle) ?? "null");
    return v && typeof v === "object" ? (v as Partial<Record<AxeKey, number>>) : null;
  } catch {
    return null;
  }
}

/** Niveau général et domaines montés d'un coup : une seule fête pour tout. */
function feteNiveau(avant: number | null, niveau: number, montes: { key: AxeKey; niveau: number }[]): Fete {
  const lignes = montes.map((m) => ({ illu: AXE[m.key].illu, texte: `${AXE[m.key].label} : niveau ${m.niveau}` }));
  if (avant !== null) {
    const grade = levelTitle(niveau) !== levelTitle(avant);
    return {
      genre: "niveau",
      illu: levelIllu(niveau),
      surtitre: grade ? "Nouveau grade" : "Niveau supérieur",
      titre: grade ? levelTitle(niveau) : `Niveau ${niveau}`,
      phrase: grade
        ? `Niveau ${niveau}. Cet écusson est à toi, il s'affiche sur ta carte.`
        : "Ton travail paie. On continue.",
      lignes: lignes.length > 0 ? lignes : undefined,
    };
  }
  if (montes.length === 1) {
    const { key, niveau: n } = montes[0];
    return {
      genre: "niveau",
      illu: AXE[key].illu,
      surtitre: AXE[key].label,
      titre: `Niveau ${n}`,
      phrase: "Ton radar vient de grandir.",
    };
  }
  return {
    genre: "niveau",
    illu: "xp",
    surtitre: "Ton radar grandit",
    titre: `${montes.length} niveaux gagnés`,
    lignes,
  };
}

export function JeuProvider({
  joueurId,
  xp: xpServeur,
  niveaux,
  serie,
  serieFaite,
  children,
}: {
  joueurId: string;
  xp: number;
  /** niveau de chaque domaine, dans l'ordre du radar : « 4,3,1,5,2,6 » */
  niveaux: string;
  serie: number;
  serieFaite: boolean;
  children: React.ReactNode;
}) {
  // Entre le geste et la réponse du serveur, la barre vit sur un compte tenu ici
  // (voir `compter`). L'ajustement se fait PENDANT le rendu où le nouveau total
  // arrive : aucune image intermédiaire où l'XP serait comptée deux fois.
  const [compte, agir] = useReducer(compter, COMPTE_VIDE);
  const [dernier, setDernier] = useState(xpServeur);
  if (dernier !== xpServeur) {
    setDernier(xpServeur);
    agir({ type: "serveur", xp: xpServeur - dernier });
  }

  const [vols, setVols] = useState<Vol[]>([]);
  const prochain = useRef(0);
  const [file, setFile] = useState<Fete[]>([]);
  // deux fêtes de série d'affilée (journée bouclée + nouveau ballon) : la
  // dernière, plus belle, remplace la première si elle n'a pas été vue
  const feter = useCallback(
    (f: Fete) =>
      setFile((q) => [
        ...q.filter(
          (o, i) =>
            i === 0 ||
            !((o.ballon !== undefined && f.ballon !== undefined) || (o.genre && o.genre === f.genre))
        ),
        f,
      ]),
    []
  );

  const envoler = useCallback(
    (gain: number, axe: AxeKey | "or", origine: Element | DOMRect | null | undefined, muet: boolean) => {
      if (gain <= 0) return;
      const rect =
        origine instanceof Element ? origine.getBoundingClientRect() : (origine ?? null);
      const calme =
        typeof window === "undefined" ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!muet) agir({ type: "decoller", xp: gain });
      if (!rect || calme) {
        if (!muet) agir({ type: "atterrir", xp: gain });
        return;
      }
      setVols((v) => [
        ...v,
        {
          id: prochain.current++,
          xp: gain,
          couleur: axe === "or" ? "#b5832b" : AXE[axe].couleur,
          illu: axe === "or" ? null : AXE[axe].illu,
          domaine: axe === "or" ? null : AXE[axe].court,
          muet,
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
        },
      ]);
    },
    []
  );
  const gagner = useCallback<JeuContexte["gagner"]>((g, a, o) => envoler(g, a, o, false), [envoler]);
  const montrer = useCallback<JeuContexte["montrer"]>((g, a, o) => envoler(g, a, o, true), [envoler]);
  const annuler = useCallback((gain: number) => agir({ type: "annuler", xp: gain }), []);

  // les orbes du domaine arrivent après la pastille : le vol ne s'efface qu'à la fin
  const finir = useCallback((vol: Vol) => setVols((v) => v.filter((o) => o.id !== vol.id)), []);
  const arriver = useCallback((vol: Vol) => {
    if (!vol.muet) agir({ type: "atterrir", xp: vol.xp });
    document.getElementById(CIBLE_ID)?.animate(
      [
        { transform: "scale(1)" },
        { transform: "scale(1.12)", offset: 0.35 },
        { transform: "scale(1)" },
      ],
      { duration: 320, easing: "cubic-bezier(.3,1.6,.6,1)" }
    );
  }, []);

  // Passage de niveau (général ou d'un domaine) et nouveau ballon : fêtés une
  // fois par appareil, sur les chiffres du SERVEUR (une XP annulée ne déclenche
  // rien).
  const niveau = xpState(xpServeur).level;
  const ballon = palierSerie(serie).min;
  useEffect(() => {
    const cle = `vpf-niveau-${joueurId}`;
    const cleDomaines = `vpf-domaines-${joueurId}`;
    const liste = niveaux.split(",").map(Number);
    const domaines = AXES.map((a, i) => ({ key: a.key, niveau: liste[i] ?? 1 }));
    const noterDomaines = () => {
      try {
        localStorage.setItem(cleDomaines, JSON.stringify(Object.fromEntries(domaines.map((d) => [d.key, d.niveau]))));
      } catch {
        // stockage coupé : la fête se rejouera, sans gravité
      }
    };
    const vu = lire(cle);
    const vus = lireDomaines(cleDomaines);
    // première ouverture sur cet appareil : on note sans fêter
    if (vu === null) ecrire(cle, niveau);
    if (vus === null) noterDomaines();
    const passe = vu !== null && niveau > vu;
    const montes = vus ? domaines.filter((d) => d.niveau > (vus[d.key] ?? Infinity)) : [];
    if (!passe && montes.length === 0) return;
    // la pastille finit d'abord son vol
    // (noté seulement à l'affichage : app fermée entre-temps, ou pendant la
    // fête du coffre qui passe avant, celle-ci attend la prochaine ouverture)
    const attente = setTimeout(() => {
      feter({
        ...feteNiveau(passe ? vu : null, niveau, montes),
        vue: () => {
          if (passe) ecrire(cle, niveau);
          noterDomaines();
        },
      });
    }, 900);
    return () => clearTimeout(attente);
  }, [niveau, niveaux, joueurId, feter]);
  useEffect(() => {
    const cle = `vpf-ballon-${joueurId}`;
    const vu = lire(cle);
    // une série cassée redescend en silence ; remonter se fête à chaque fois
    if (vu === null || ballon <= vu || ballon < 3) {
      ecrire(cle, ballon);
      return;
    }
    const p = palierSerie(ballon);
    const attente = setTimeout(
      () =>
        feter({
          vue: () => ecrire(cle, ballon),
          ballon,
          surtitre: `${ballon} jours de suite`,
          titre: p.nom,
          phrase: p.phrase,
        }),
      0
    );
    return () => clearTimeout(attente);
  }, [ballon, joueurId, feter]);

  const valeur = useMemo<JeuContexte>(
    () => ({ xp: xpState(xpServeur - compte.retenu + compte.avance), serie, serieFaite, gagner, montrer, annuler, feter }),
    [xpServeur, compte, serie, serieFaite, gagner, montrer, annuler, feter]
  );

  return (
    <Contexte.Provider value={valeur}>
      {children}
      {vols.map((v) => (
        <VolXp key={v.id} vol={v} onArrivee={arriver} onFin={finir} />
      ))}
      {file[0] && (
        <PleinEcran
          fete={file[0]}
          onFin={() => {
            const f = file[0];
            setFile((q) => q.slice(1));
            // l'XP du plein écran part à son tour vers la barre et vers Ma carte
            if (f.xp && f.axe)
              montrer(f.xp, f.axe, new DOMRect(window.innerWidth / 2, window.innerHeight * 0.55, 0, 0));
          }}
        />
      )}
    </Contexte.Provider>
  );
}

/** L'onglet Ma carte reçoit les orbes : il sursaute et dit quel domaine monte. */
function echoCarte(vol: Vol) {
  const onglet = document.getElementById(ONGLET_CARTE_ID);
  if (!onglet || !vol.domaine) return;
  onglet.animate(
    [
      { transform: "translateY(0) scale(1)" },
      { transform: "translateY(-7px) scale(1.16)", offset: 0.35 },
      { transform: "translateY(0) scale(1)" },
    ],
    { duration: 380, easing: "cubic-bezier(.3,1.6,.6,1)" }
  );
  const r = onglet.getBoundingClientRect();
  const mot = document.createElement("span");
  mot.textContent = `+${vol.xp} ${vol.domaine}`;
  mot.setAttribute("aria-hidden", "true");
  Object.assign(mot.style, {
    position: "fixed",
    zIndex: "66",
    left: `${Math.max(8, r.left + r.width / 2)}px`,
    top: `${r.top - 6}px`,
    transform: "translate(-50%,-100%)",
    pointerEvents: "none",
    whiteSpace: "nowrap",
    textTransform: "uppercase",
    padding: "4px 10px",
    borderRadius: "999px",
    background: vol.couleur,
    color: "#fff",
    font: "italic 800 16px/1 var(--font-cond)",
    boxShadow: "0 4px 12px rgba(10,18,48,.25)",
  });
  document.body.appendChild(mot);
  // collé au bord gauche, le mot ne sort pas de l'écran
  const d = mot.getBoundingClientRect().left;
  if (d < 8) mot.style.left = `${r.left + r.width / 2 + (8 - d)}px`;
  mot
    .animate(
      [
        { transform: "translate(-50%,-70%) scale(.6)", opacity: 0 },
        { transform: "translate(-50%,-100%) scale(1.08)", opacity: 1, offset: 0.18 },
        { transform: "translate(-50%,-110%) scale(1)", opacity: 1, offset: 0.75 },
        { transform: "translate(-50%,-150%) scale(1)", opacity: 0 },
      ],
      { duration: 1300, easing: "ease-out", fill: "both" }
    )
    .finished.catch(() => {})
    .then(() => mot.remove());
}

const NB_OR = 4;
const NB_DOMAINE = 6;

/**
 * Le gain qui se voit : une onde part du bouton, la pastille « +10 XP » file
 * vers la barre du haut avec ses éclats d'or, et les orbes à la couleur du
 * domaine descendent vers l'onglet Ma carte.
 */
function VolXp({
  vol,
  onArrivee,
  onFin,
}: {
  vol: Vol;
  /** la pastille touche la barre du haut */
  onArrivee: (v: Vol) => void;
  /** plus rien ne bouge */
  onFin: (v: Vol) => void;
}) {
  const boite = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = boite.current;
    const cible = document.getElementById(CIBLE_ID)?.getBoundingClientRect();
    if (!el || !cible) {
      onArrivee(vol);
      onFin(vol);
      return;
    }
    const dx = cible.left + cible.width / 2 - vol.x;
    const dy = cible.top + cible.height / 2 - vol.y;
    // arc : on s'écarte du côté opposé à la barre avant de filer dessus
    const ecart = dx > 0 ? -34 : 34;
    const [pastille, onde, ...eclats] = [...el.children] as HTMLElement[];
    const anims: Animation[] = [];

    anims.push(
      pastille.animate(
        [
          { transform: "translate(-50%,-50%) scale(.3)", opacity: 0 },
          { transform: "translate(-50%,-50%) translate(0,-26px) scale(1.18)", opacity: 1, offset: 0.16 },
          { transform: "translate(-50%,-50%) translate(0,-30px) scale(1)", opacity: 1, offset: 0.34, easing: "ease-in" },
          {
            transform: `translate(-50%,-50%) translate(${dx * 0.35 + ecart}px,${dy * 0.5}px) scale(.95)`,
            opacity: 1,
            offset: 0.68,
            easing: "ease-in",
          },
          { transform: `translate(-50%,-50%) translate(${dx}px,${dy}px) scale(.45)`, opacity: 0.9 },
        ],
        { duration: 980, easing: "cubic-bezier(.3,1.5,.6,1)", fill: "both" }
      )
    );
    anims.push(
      onde.animate(
        [
          { transform: "translate(-50%,-50%) scale(.2)", opacity: 0.75 },
          { transform: "translate(-50%,-50%) scale(1)", opacity: 0 },
        ],
        { duration: 520, easing: "ease-out", fill: "both" }
      )
    );

    const onglet = vol.domaine ? document.getElementById(ONGLET_CARTE_ID)?.getBoundingClientRect() : null;
    const cx = onglet ? onglet.left + onglet.width / 2 - vol.x : 0;
    const cy = onglet ? onglet.top + onglet.height / 2 - vol.y : 0;
    eclats.forEach((n, i) => {
      const versCarte = i >= NB_OR;
      if (versCarte && !onglet) return;
      const angle = (i / eclats.length) * Math.PI * 2 + 0.4;
      const r = 30 + (i % 3) * 12;
      const [tx, ty] = versCarte ? [cx, cy] : [dx, dy];
      const a = n.animate(
        [
          { transform: "translate(-50%,-50%) scale(.3)", opacity: 0 },
          {
            transform: `translate(-50%,-50%) translate(${Math.cos(angle) * r}px,${Math.sin(angle) * r - 14}px) scale(1)`,
            opacity: 1,
            offset: 0.24,
            easing: "ease-in-out",
          },
          {
            transform: `translate(-50%,-50%) translate(${tx * 0.4 + (versCarte ? -ecart : ecart)}px,${ty * 0.45}px) scale(.95)`,
            opacity: 1,
            offset: 0.62,
            easing: "ease-in",
          },
          { transform: `translate(-50%,-50%) translate(${tx}px,${ty}px) scale(.4)`, opacity: 0.5 },
        ],
        { duration: versCarte ? 900 : 820, delay: 60 + i * 34, easing: "ease-out", fill: "both" }
      );
      anims.push(a);
    });

    let vivant = true;
    anims[0].finished.then(() => vivant && onArrivee(vol)).catch(() => {});
    // le premier orbe arrivé fait réagir l'onglet
    const premiere = anims[2 + NB_OR] as Animation | undefined;
    if (onglet && premiere) premiere.finished.then(() => vivant && echoCarte(vol)).catch(() => {});
    void Promise.allSettled(anims.map((a) => a.finished)).then(() => vivant && onFin(vol));
    return () => {
      vivant = false;
      anims.forEach((a) => a.cancel());
    };
  }, [vol, onArrivee, onFin]);

  return createPortal(
    <div
      ref={boite}
      aria-hidden
      className="pointer-events-none fixed z-[65]"
      style={{ left: vol.x, top: vol.y }}
    >
      <span
        className="ed-value absolute flex items-center gap-2 whitespace-nowrap rounded-full border-2 border-white/70 px-3.5 py-2 text-[24px] text-white opacity-0 shadow-[0_6px_18px_rgba(10,18,48,.32)]"
        style={{ background: vol.couleur }}
      >
        {vol.illu && (
          <span className="-my-1.5 -ml-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white">
            <Illu nom={vol.illu} taille={28} priority />
          </span>
        )}
        +{vol.xp} XP
      </span>
      <i
        className="absolute block h-[150px] w-[150px] rounded-full opacity-0"
        style={{ border: `5px solid ${vol.couleur}` }}
      />
      {Array.from({ length: NB_OR + NB_DOMAINE }, (_, i) => (
        <i
          key={i}
          className={`absolute block rounded-full opacity-0 ${i < NB_OR ? "h-2 w-2" : "h-3.5 w-3.5 border-2 border-white/80"}`}
          style={{ background: i < NB_OR ? "#d9a441" : vol.couleur }}
        />
      ))}
    </div>,
    document.body
  );
}

function PleinEcran({ fete, onFin }: { fete: Fete; onFin: () => void }) {
  const bouton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    fete.vue?.();
    if (fete.ballon) perfectWeekFeedback();
    else recordBeatenFeedback();
    bouton.current?.focus({ preventScroll: true });
    const liberer = verrouillerDefilement();
    const clavier = (e: KeyboardEvent) => e.key === "Escape" && onFin();
    window.addEventListener("keydown", clavier);
    return () => {
      liberer();
      window.removeEventListener("keydown", clavier);
    };
    // une fête = un montage
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fete]);

  return createPortal(
    <div
      key={fete.titre}
      role="dialog"
      aria-modal="true"
      aria-label={`${fete.surtitre} : ${fete.titre}`}
      // centré par les marges automatiques du premier et du dernier élément : sur
      // un petit écran, ce qui dépasse défile au lieu d'être coupé
      className="ed ed-nuit jeu-fete fixed inset-0 z-[68] flex flex-col items-center overflow-y-auto overscroll-contain rounded-none px-7 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))] text-center"
      style={{ borderRadius: 0 }}
    >
      <Confetti count={60} />
      <div className="jeu-rayons" aria-hidden />
      <div className="jeu-fete-illu relative mt-auto shrink-0">
        {fete.ballon !== undefined ? (
          <Ballon jours={fete.ballon} taille={210} />
        ) : (
          <Illu nom={fete.illu ?? "trophee"} taille={fete.lignes?.length ? 160 : 210} priority />
        )}
      </div>
      <p className="jeu-fete-texte ed-value relative mt-7 text-[19px] text-warm">{fete.surtitre}</p>
      <h2
        className={`jeu-fete-texte ed-display relative mt-1 text-balance text-white ${
          fete.titre.length > 16 ? "text-[42px]" : "text-[56px]"
        }`}
      >
        {fete.titre}
      </h2>
      {fete.phrase && (
        <p className="jeu-fete-texte relative mt-3 max-w-[19rem] text-[16px] leading-relaxed text-white/80">
          {fete.phrase}
        </p>
      )}
      {fete.xp ? (
        <p className="jeu-fete-texte ed-value relative mt-4 text-[56px] text-warm">+{fete.xp} XP</p>
      ) : null}
      {fete.lignes && fete.lignes.length > 0 && (
        <ul className="jeu-fete-texte relative mt-5 w-full max-w-[19rem] divide-y divide-white/12 border-y border-white/12 text-left">
          {fete.lignes.map((l) => (
            <li key={l.texte} className="flex items-center gap-3 py-2 text-[15px] font-semibold">
              <Illu nom={l.illu} taille={34} />
              {l.texte}
            </li>
          ))}
        </ul>
      )}
      <button
        ref={bouton}
        type="button"
        onClick={onFin}
        className="ed-btn ed-btn-rouge relative mb-auto mt-9 w-full max-w-[19rem] shrink-0"
      >
        {fete.bouton ?? "Continuer"}
      </button>
    </div>,
    document.body
  );
}
