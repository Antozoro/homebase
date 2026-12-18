"use client";

import { RefreshCw, WifiOff } from "lucide-react";
import type { Household } from "@/lib/useHousehold";

function since(ms: number | null): string {
  if (!ms) return "mai";
  const mins = Math.round((Date.now() - ms) / 60000);
  if (mins < 1) return "meno di un minuto fa";
  if (mins < 60) return `${mins} min fa`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? "ora" : "ore"} fa`;
  const days = Math.round(hours / 24);
  return `${days} ${days === 1 ? "giorno" : "giorni"} fa`;
}

/** Avviso visibile solo quando questo telefono non riesce a sincronizzarsi con l'altro. */
export function SyncAlert({ hs }: { hs: Household }) {
  if (!hs.hasCloud || !hs.failing) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 mx-auto max-w-2xl px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
    <div role="alert" className="pointer-events-auto flex items-start gap-3 rounded-[18px] border border-bad/40 bg-surface p-3 shadow-lg">
      <WifiOff size={20} className="mt-0.5 shrink-0 text-bad" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold">Questo telefono non è sincronizzato</p>
        <p className="text-xs text-muted">
          Ultima volta: {since(hs.lastSync)}. Quello che scrivi resta salvato qui e parte appena torna la connessione.
        </p>
      </div>
      <button
        type="button"
        onClick={hs.retrySync}
        className="flex min-h-10 shrink-0 items-center gap-1.5 rounded-full bg-ink px-3.5 text-sm font-semibold text-white"
      >
        <RefreshCw size={14} aria-hidden />
        Riprova
      </button>
    </div>
    </div>
  );
}
