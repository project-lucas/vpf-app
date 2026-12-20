import type { ReactNode } from "react";
import { ChevronDownIcon } from "@/components/icons";

/** Un réglage replié : le titre dit l'essentiel, le détail se déplie. */
export function Volet({ titre, sous, children }: { titre: string; sous?: string; children: ReactNode }) {
  return (
    <details className="group">
      <summary className="flex min-h-[60px] cursor-pointer list-none items-center justify-between gap-3 py-2 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block text-[17px] font-bold leading-tight">{titre}</span>
          {sous && <span className="mt-0.5 block truncate text-[14px] text-meta">{sous}</span>}
        </span>
        <ChevronDownIcon
          size={20}
          className="shrink-0 text-meta transition-transform group-open:rotate-180 motion-reduce:transition-none"
        />
      </summary>
      <div className="pb-6 pt-2">{children}</div>
    </details>
  );
}
