"use client";

import { LEVEL_GROUPS, type Level } from "@/lib/levels";

/**
 * Choix d'un niveau de championnat en boutons (une rangée par échelon :
 * départemental, régional, national). Un champ caché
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
          <span className="w-[92px] shrink-0 text-[13px] text-meta">{group.label}</span>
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
                  className={`ed-value relative h-11 rounded-xl border-2 text-[18px] transition-colors ${
                    selected
                      ? "border-ink bg-ink text-white"
                      : "border-bord bg-card text-ink"
                  }`}
                >
                  {level}
                  {ownLevel === level && (
                    <span
                      className="absolute -right-1 -top-2 rounded-md bg-warm px-1.5 text-[12px] leading-[17px] text-ink"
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
