"use client";

import type { ReactNode } from "react";

export interface EdTab {
  key: string;
  label: string;
  count?: number;
  icon?: ReactNode;
}

/**
 * Onglets du côté joueur : une piste claire, l'onglet actif en pastille navy.
 * Le compteur suit le libellé en petit.
 */
export function EditorialTabs({
  tabs,
  active,
  onChange,
  className = "",
}: {
  tabs: EdTab[];
  active: string;
  onChange: (key: string) => void;
  className?: string;
}) {
  return (
    <div role="tablist" className={`flex items-stretch gap-1 rounded-2xl bg-tan p-1 ${className}`}>
      {tabs.map((tab) => {
        const isActive = tab.key === active;
        return (
          <button
            key={tab.key}
            role="tab"
            type="button"
            aria-selected={isActive}
            onClick={() => onChange(tab.key)}
            className={`ed-value flex min-h-11 min-w-0 ${
              // à quatre, chaque onglet prend la largeur de son mot
              tabs.length > 3 ? "flex-auto px-1.5" : "flex-1 px-2"
            } items-center justify-center gap-1.5 whitespace-nowrap rounded-xl text-[17px] max-[350px]:text-[15px] transition-colors ${
              isActive ? "bg-ink text-white" : "text-meta"
            }`}
          >
            {tab.icon && <span aria-hidden>{tab.icon}</span>}
            <span>{tab.label}</span>
            {tab.count != null && (
              <span className={`text-[14px] ${isActive ? "text-warm" : "text-muted"}`}>{tab.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
