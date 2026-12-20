// Primitives des écrans joueur : la direction du site vpf-basket, en clair.
// Blanc cassé, navy, titres Barlow Condensed italique, cartes arrondies à
// tranche. Rouge = action, or = récompense. Purement présentationnel.

import type { ReactNode } from "react";

/** Surtitre discret. */
export function Overline({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <p className={`ed-overline ${className}`}>{children}</p>;
}

/** Titre d'écran ou de bloc (italique, capitales). */
export function DisplayTitle({
  children,
  className = "",
  as: Tag = "h1",
}: {
  children: ReactNode;
  className?: string;
  as?: "h1" | "h2" | "h3" | "p";
}) {
  return <Tag className={`ed-display ${className}`}>{children}</Tag>;
}

/** Citation entre guillemets « … ». */
export function Quote({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <p className={`ed-serif ${className}`}>
      <span aria-hidden>«&nbsp;</span>
      {children}
      <span aria-hidden>&nbsp;»</span>
    </p>
  );
}

/** Filet. */
export function Rule({ thin = false, className = "" }: { thin?: boolean; className?: string }) {
  return <hr className={`${thin ? "ed-rule-thin" : "ed-rule"} ${className}`} />;
}

/** Filet tricolore incliné : la signature du site, à poser une fois par écran. */
export function Tricolore({ className = "" }: { className?: string }) {
  return (
    <span aria-hidden className={`inline-flex -skew-x-[18deg] gap-[3px] ${className}`}>
      <i className="block h-1 w-[18px] bg-[#165ce0]" />
      <i className="block h-1 w-[18px] bg-[#c9cedd]" />
      <i className="block h-1 w-[18px] bg-orange" />
    </span>
  );
}

/** En-tête d'écran : filet tricolore, titre, une phrase. */
export function EnTete({
  titre,
  children,
  action,
  className = "",
}: {
  titre: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <header className={`flex items-end justify-between gap-4 ${className}`}>
      <div className="min-w-0">
        <Tricolore />
        <DisplayTitle className="mt-2 text-[38px]">{titre}</DisplayTitle>
        {children && <p className="mt-1.5 text-[14px] leading-snug text-meta">{children}</p>}
      </div>
      {action && <div className="shrink-0 pb-1">{action}</div>}
    </header>
  );
}

/** Titre de section, avec une valeur ou un lien à droite. */
export function SectionHead({
  children,
  icon,
  droite,
  className = "",
}: {
  children: ReactNode;
  icon?: ReactNode;
  droite?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex items-center justify-between gap-3 ${className}`}>
      <h2 className="ed-display flex items-center gap-2 text-[22px]">
        {icon}
        {children}
      </h2>
      {droite && <span className="ed-meta shrink-0 text-[13px]">{droite}</span>}
    </div>
  );
}

/** Ligne étoilée (message de célébration). */
export function StarLine({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <p className={`ed-value flex items-center justify-center gap-2 text-or-encre ${className}`}>
      <span aria-hidden>★</span>
      <span>{children}</span>
      <span aria-hidden>★</span>
    </p>
  );
}

/** Carte blanche à tranche. */
export function Carte({
  children,
  className = "",
  ...props
}: { children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`ed-carte p-4 ${className}`} {...props}>
      {children}
    </div>
  );
}

/** Barre de progression inclinée, à la couleur d'un domaine (or par défaut). */
export function Barre({
  valeur,
  max = 100,
  couleur = "var(--color-warm)",
  hauteur = 10,
  sombre = false,
  label,
  className = "",
}: {
  valeur: number;
  max?: number;
  couleur?: string;
  hauteur?: number;
  /** posée sur un bloc navy */
  sombre?: boolean;
  label?: string;
  className?: string;
}) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (valeur / max) * 100)) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(valeur)}
      aria-valuemin={0}
      aria-valuemax={max}
      className={`relative w-full overflow-hidden rounded-full ${sombre ? "bg-white/15" : "bg-tan"} ${className}`}
      style={{ height: hauteur }}
    >
      <div
        className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-700 ease-out"
        style={{ width: `${pct}%`, background: couleur }}
      >
        {/* reflet : un filet clair en haut, comme sur un tube de jeu */}
        {pct > 6 && hauteur >= 8 && (
          <span className="absolute inset-x-1.5 top-[22%] block h-[22%] rounded-full bg-white/45" />
        )}
      </div>
    </div>
  );
}

/** Bouton icône carré 46 px, à tranche. */
export function SquareIconButton({
  children,
  filled = false,
  className = "",
  ...props
}: {
  children: ReactNode;
  filled?: boolean;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] border-2 border-b-4 transition-[transform,border-width] active:translate-y-0.5 active:border-b-2 ${
        filled ? "border-[#050919] bg-ink text-white" : "border-bord bg-card text-ink"
      } disabled:cursor-not-allowed disabled:opacity-40 ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
