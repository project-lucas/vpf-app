"use client";

import {
  cloneElement,
  isValidElement,
  useId,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactElement,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { ChevronDownIcon } from "@/components/icons";

/** Bouton à tranche : navy, rouge (l'action principale, une par écran), or
 *  (une récompense à prendre) ou clair (secondaire). */
export function EdButton({
  variant = "navy",
  full = false,
  className = "",
  children,
  ...props
}: {
  variant?: "navy" | "red" | "gold" | "ghost";
  full?: boolean;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  const styles =
    variant === "red"
      ? "ed-btn-rouge"
      : variant === "gold"
        ? "ed-btn-or"
        : variant === "ghost"
          ? "ed-btn-clair"
          : "";
  return (
    <button type="button" className={`ed-btn ${styles} ${full ? "w-full" : ""} ${className}`} {...props}>
      {children}
    </button>
  );
}

/** Champ : libellé au-dessus, contrôle en dessous. */
export function EdField({ label, children }: { label: string; children: ReactNode }) {
  const generatedId = useId();
  let control = children;
  let htmlFor: string | undefined;
  if (isValidElement(children)) {
    const child = children as ReactElement<{ id?: string }>;
    htmlFor = child.props.id ?? generatedId;
    if (!child.props.id) control = cloneElement(child, { id: htmlFor });
  }
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-[13px] font-semibold text-ink">
        {label}
      </label>
      {control}
    </div>
  );
}

/** Saisie texte. */
export function EdInput({ className = "", ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`ed-field ${className}`} {...props} />;
}

/** Texte long. */
export function EdTextarea({ className = "", ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`ed-field min-h-20 resize-none ${className}`} {...props} />;
}

/** Liste déroulante + chevron. */
export function EdSelect({ className = "", ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative flex items-center">
      <select className={`ed-select ${className}`} {...props} />
      <ChevronDownIcon
        size={18}
        className="pointer-events-none absolute right-3 text-ink"
      />
    </div>
  );
}
