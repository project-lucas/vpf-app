import { CheckIcon } from "@/components/icons";
import { Illu } from "@/components/jeu/Illu";

/** Les deux rendez-vous du week-end : feuille de match et bilan. */
export function TuileAction({
  illu,
  titre,
  fait,
  rappel,
  onClick,
}: {
  illu: string;
  titre: string;
  fait: boolean;
  /** week-end, rien de rempli : la tuile se signale */
  rappel: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`ed-carte relative flex flex-col items-start px-3.5 py-3 text-left transition-transform active:translate-y-0.5 ${
        rappel ? "!border-orange" : ""
      }`}
    >
      <Illu nom={illu} taille={54} className={fait ? "opacity-60" : ""} />
      <span className="ed-value mt-2 text-[19px] leading-[1.05]">{titre}</span>
      <span className={`mt-1 text-[13px] font-semibold ${rappel ? "text-orange" : "text-meta"}`}>
        {fait ? "C'est fait" : rappel ? "À remplir ce week-end" : "Remplir"}
      </span>
      {fait && (
        <span className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full bg-ink text-warm">
          <CheckIcon size={16} strokeWidth={3} />
        </span>
      )}
    </button>
  );
}
