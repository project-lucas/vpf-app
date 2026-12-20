import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getParentChild } from "@/lib/parent-data";
import { canUseHygiene } from "@/lib/offers";
import { computeHygieneAverages, formatHours, HYGIENE_CRITERIA, HYGIENE_MAX } from "@/lib/hygiene";
import { formatDateFr } from "@/lib/dates";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardTitle } from "@/components/ui/Card";
import { StatCard } from "@/components/ui/StatCard";
import { EmptyState } from "@/components/ui/EmptyState";
import type { HygieneLog } from "@/lib/types";

export const metadata = { title: "Hygiène — VPF" };
export const dynamic = "force-dynamic";

export default async function ParentHygienePage() {
  const child = await getParentChild();
  // écran de l'offre formation uniquement — même règle que côté joueur
  if (!child || !canUseHygiene(child.offer)) notFound();

  const supabase = await createClient();
  const { data } = await supabase
    .from("hygiene_logs")
    .select("*")
    .eq("player_id", child.playerId)
    .order("log_date", { ascending: false });

  const logs = (data ?? []) as HygieneLog[];
  const averages = computeHygieneAverages(logs);

  return (
    <>
      <PageHeader
        title="Hygiène de vie"
        subtitle={`Sommeil, hydratation et nutrition de ${child.firstName} au jour le jour.`}
      />

      {averages.days === 0 ? (
        <EmptyState>
          {child.firstName} n&apos;a pas encore rempli sa fiche hygiène de vie.
        </EmptyState>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2.5">
            <StatCard label="Sommeil moyen" value={formatHours(averages.sleepHours)} />
            <StatCard label="Jours saisis" value={`${averages.days}`} />
          </div>

          <Card className="mt-4">
            <CardTitle>Moyennes nutrition</CardTitle>
            <ul className="space-y-3.5">
              {HYGIENE_CRITERIA.map((c) => {
                const note = Math.round(averages.scores[c.key] * 10) / 10;
                return (
                  <li key={c.key}>
                    <div className="flex items-baseline justify-between text-sm">
                      <span className="font-semibold text-navy-800">{c.label}</span>
                      <span className="font-bold tabular-nums text-navy-900">
                        {note.toLocaleString("fr-FR")}/{HYGIENE_MAX}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-navy-50">
                      <div
                        className="h-full rounded-full bg-navy-700"
                        style={{ width: `${(note / HYGIENE_MAX) * 100}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>

          <Card className="mt-4">
            <CardTitle>Derniers jours</CardTitle>
            <div className="divide-y divide-navy-50">
              {logs.slice(0, 10).map((log) => (
                <div key={log.id} className="py-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-navy-800">
                      {formatDateFr(log.log_date)}
                    </span>
                    <span className="text-sm font-bold text-navy-800">
                      {formatHours(Number(log.sleep_hours))}{" "}
                      <span className="text-xs font-medium text-navy-400">de sommeil</span>
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {HYGIENE_CRITERIA.map((c) => (
                      <span
                        key={c.key}
                        className="rounded-full bg-navy-50 px-2 py-0.5 text-[11px] font-semibold text-navy-500"
                      >
                        {c.label} {log[c.key]}/5
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </>
      )}
    </>
  );
}
