"use client";

import { LEVEL_GROUPS, type Level } from "@/lib/levels";

/**
 * Choix d'un niveau de championnat en boutons (une rangée par échelon :
 * départemental, régional, national). Thème éditorial joueur. Un champ caché
 * porte la valeur dans le formulaire quand `name` est donné.
 */
export function LevelPicker({
  value,
  onChange,
  name,
  ownLevel,
}: {
  value: Level | null;
  onChange: (level: Level) => void;
  name?: string;
  /** niveau du joueur : marqué « Toi » pour se repérer */
  ownLevel?: Level | null;
}) {
  return (
    <div className="space-y-2" role="radiogroup">
      {name && <input type="hidden" name={name} value={value ?? ""} />}
      {LEVEL_GROUPS.map((group) => (
        <div key={group.label} className="flex items-center gap-2">
          <span className="ed-meta w-[86px] shrink-0 text-[9px] text-meta">{group.label}</span>
          <div className="grid flex-1 grid-cols-4 gap-1.5">
            {group.levels.map((level) => {
              const selected = value === level;
              return (
                <button
                  key={level}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => onChange(level)}
                  className={`relative rounded-md border-2 py-1.5 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange/40 ${
                    selected
                      ? "border-ink bg-ink text-paper"
                      : "border-ink/30 bg-transparent text-ink hover:border-ink"
                  }`}
                >
                  {level}
                  {ownLevel === level && (
                    <span
                      className={`absolute -top-2 right-0.5 rounded-sm px-1 text-[8px] font-bold uppercase leading-[14px] ${
                        selected ? "bg-orange text-paper" : "bg-card text-orange"
                      }`}
                    >
                      Toi
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
