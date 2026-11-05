"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { getMyRecentOpponents } from "@/app/actions/player";
import { OPPONENT_MAX_LENGTH, suggestClubs } from "@/lib/clubs-idf";

/**
 * Saisie de l'équipe adverse : champ texte + suggestions (clubs d'Île-de-
 * France de la FFBB, adversaires déjà rencontrés en tête). Le texte libre
 * reste permis — un club hors région se tape tel quel. Combobox ARIA :
 * flèches pour parcourir, Entrée pour choisir, Échap pour fermer.
 */
export function OpponentInput({
  name,
  id,
  required,
}: {
  name: string;
  id?: string;
  required?: boolean;
}) {
  const listId = useId();
  const [value, setValue] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [recent, setRecent] = useState<string[]>([]);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let cancelled = false;
    getMyRecentOpponents()
      .then((names) => {
        if (!cancelled) setRecent(names);
      })
      .catch(() => {
        // sans historique, les suggestions FFBB suffisent
      });
    return () => {
      cancelled = true;
      if (blurTimer.current) clearTimeout(blurTimer.current);
    };
  }, []);

  const suggestions = useMemo(() => suggestClubs(value, recent), [value, recent]);
  const showList = open && suggestions.length > 0;

  function choose(name: string) {
    setValue(name);
    setOpen(false);
    setActive(-1);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!showList) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (i + 1) % suggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
    } else if (e.key === "Enter" && active >= 0) {
      e.preventDefault();
      choose(suggestions[active].name);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div className="relative">
      <input
        id={id}
        name={name}
        type="text"
        required={required}
        minLength={2}
        maxLength={OPPONENT_MAX_LENGTH}
        autoComplete="off"
        autoCapitalize="words"
        placeholder="Tape le nom du club ou de la ville"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        // le clic sur une suggestion arrive après le blur : on laisse le temps
        onBlur={() => {
          blurTimer.current = setTimeout(() => setOpen(false), 150);
        }}
        onKeyDown={handleKeyDown}
        className="ed-field"
      />
      {showList && (
        <ul
          id={listId}
          role="listbox"
          className="absolute inset-x-0 top-full z-20 mt-1 max-h-64 overflow-y-auto rounded-md border-2 border-ink bg-card py-1 shadow-lg"
        >
          {suggestions.map((s, i) => (
            <li
              key={s.name}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(s.name);
              }}
              className={`cursor-pointer px-3 py-2 ${i === active ? "bg-ink text-paper" : "text-ink hover:bg-ink/5"}`}
            >
              <span className="block text-sm font-bold">{s.name}</span>
              {s.detail && (
                <span className={`block text-[11px] ${i === active ? "text-paper/75" : "text-meta"}`}>
                  {s.detail}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
