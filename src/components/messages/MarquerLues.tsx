"use client";

import { useEffect } from "react";
import { markAnnouncementsRead } from "@/app/actions/messages";

/** Ouvrir la page, c'est avoir lu : la pastille du menu s'éteint. */
export function MarquerLues({ ids }: { ids: string[] }) {
  const cle = ids.join(",");
  useEffect(() => {
    if (cle) void markAnnouncementsRead(cle.split(","));
  }, [cle]);
  return null;
}
