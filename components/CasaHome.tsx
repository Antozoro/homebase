"use client";

import Image from "next/image";
import { ChefHat, Receipt, ShoppingBasket, Sparkles } from "lucide-react";
import { SyncBadge } from "@/components/ui";
import { dueSoonCount, toIsoDate } from "@/lib/bills";
import { listTasks, missedLastWeek, todoThisWeek } from "@/lib/cleaning";
import type { Entries } from "@/lib/types";
import type { SyncStatus } from "@/lib/useHousehold";

export type ModuleId = "cibo" | "spesa" | "pulizie" | "bollette";

interface ModuleDef {
  id: ModuleId;
  label: string;
  description: string;
  icon: typeof ChefHat;
  tint: string;
  comingSoon?: boolean;
}

const MODULES: ModuleDef[] = [
  { id: "cibo", label: "Cibo", description: "Piani e cucina", icon: ChefHat, tint: "#b6694c" },
  { id: "spesa", label: "Spesa", description: "Lista della settimana", icon: ShoppingBasket, tint: "#5f8f6e" },
  { id: "pulizie", label: "Pulizie", description: "Turni settimanali", icon: Sparkles, tint: "#5a9bb8" },
  { id: "bollette", label: "Bollette", description: "Scadenze e affitto", icon: Receipt, tint: "#8a7465" },
];

export function CasaHome({
  status,
  entries,
  onOpen,
}: {
  status: SyncStatus;
  entries: Entries;
  onOpen: (id: ModuleId) => void;
}) {
  const dueSoon = dueSoonCount(entries, toIsoDate(new Date()));
  const tasks = listTasks(entries);
  const missed = missedLastWeek(entries, tasks).length;
  const todo = todoThisWeek(entries, tasks);
  const cleaningText =
    missed > 0 ? `${missed} non fatte la scorsa settimana` : todo > 0 ? `${todo} da fare questa settimana` : null;
  return (
    <div className="relative flex-1 overflow-hidden">
      <div
        className="absolute inset-0 -z-10"
        style={{ background: "linear-gradient(180deg, #cfe4ec 0%, #cfe4ec 14%, #f3dfc4 50%, var(--color-canvas) 72%)" }}
        aria-hidden
      />

      <div className="px-4 pt-[calc(env(safe-area-inset-top)+2rem)] pb-[calc(env(safe-area-inset-bottom)+1.5rem)]">
        <header className="flex items-center gap-3 pb-1">
          <Image
            src="/icon-192.png"
            alt=""
            width={52}
            height={52}
            priority
            className="rounded-2xl shadow-[0_2px_10px_rgba(0,0,0,0.12)]"
          />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-extrabold tracking-tight text-ink">Homebase</h1>
            <p className="text-sm text-muted">Antonio &amp; Gilda</p>
          </div>
          <SyncBadge status={status} />
        </header>

        <div className="mt-6 grid grid-cols-2 gap-3">
          {MODULES.map(({ id, label, description, icon: Icon, tint, comingSoon }) => (
            <button
              key={id}
              type="button"
              disabled={comingSoon}
              aria-disabled={comingSoon}
              onClick={() => onOpen(id)}
              className="flex min-h-36 flex-col items-start gap-2.5 rounded-[24px] bg-white/85 p-4 text-left shadow-[0_4px_18px_rgba(90,60,40,0.1)] backdrop-blur-sm transition disabled:opacity-60 disabled:shadow-none"
            >
              <span
                className="grid size-11 place-items-center rounded-full"
                style={{ background: `${tint}26`, color: tint }}
              >
                <Icon size={22} aria-hidden />
              </span>
              <span className="text-base font-bold text-ink">{label}</span>
              <span className="text-xs text-muted">
                {id === "bollette" && dueSoon > 0
                  ? `${dueSoon} da pagare a breve`
                  : id === "pulizie" && cleaningText
                    ? cleaningText
                    : description}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
