"use client";

import type { PersonId } from "@/lib/types";
import { ChevronLeft } from "lucide-react";
import { RemindersView } from "@/components/RemindersView";
import { SyncBadge } from "@/components/ui";
import type { Household } from "@/lib/useHousehold";

export function PromemoriaModule({ hs, me, onBack }: { hs: Household; me: PersonId | null; onBack: () => void }) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-[#cfe4ec] px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-3">
        <div className="flex min-w-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onBack}
            aria-label="Torna a Casa"
            className="-ml-1.5 grid size-9 shrink-0 place-items-center rounded-full text-ink"
          >
            <ChevronLeft size={22} aria-hidden />
          </button>
          <h1 className="truncate text-lg font-bold tracking-tight">Promemoria</h1>
        </div>
        <SyncBadge status={hs.status} />
      </header>

      <main className="flex-1 px-4 pt-5 pb-[calc(env(safe-area-inset-bottom)+1.5rem)]">
        {!hs.ready ? (
          <p className="py-10 text-center text-sm text-muted" role="status">
            Carico i promemoria
          </p>
        ) : (
          <RemindersView hs={hs} me={me} />
        )}
      </main>
    </div>
  );
}
