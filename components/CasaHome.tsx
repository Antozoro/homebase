"use client";

import Image from "next/image";
import { useState } from "react";
import { CalendarDays, ChefHat, ClipboardCheck, Gift, Sofa, Receipt, ShoppingBasket, Sparkles } from "lucide-react";
import { SyncBadge } from "@/components/ui";
import { dueSoonCount, remindersDueSoon, toIsoDate } from "@/lib/bills";
import { upcomingCounts } from "@/lib/calendar";
import { toBuyCount } from "@/lib/wishes";
import { furnToBuyCount } from "@/lib/furniture";
import { listTasks, missedLastWeek, todoThisWeek } from "@/lib/cleaning";
import type { Entries, PersonId } from "@/lib/types";
import type { SyncStatus } from "@/lib/useHousehold";

export type ModuleId = "cibo" | "spesa" | "pulizie" | "bollette" | "calendario" | "promemoria" | "desideri" | "arredo";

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
  { id: "calendario", label: "Calendario", description: "Impegni di tutti e due", icon: CalendarDays, tint: "#9b6bb5" },
  { id: "promemoria", label: "Promemoria", description: "Caldaia, assicurazioni, abbonamenti", icon: ClipboardCheck, tint: "#b8923a" },
  { id: "desideri", label: "Desideri", description: "Idee regalo e cose da prendere", icon: Gift, tint: "#d0668a" },
  { id: "arredo", label: "Cose per casa", description: "Arredamento e acquisti per la casa", icon: Sofa, tint: "#8a6f4e" },
];

/** "Non ora" vale finché non ricarichi l'app, anche se entri e esci dai moduli. */
let askDismissedThisSession = false;

export function CasaHome({
  status,
  entries,
  me,
  meLoaded,
  onSetMe,
  onOpen,
  footer,
}: {
  status: SyncStatus;
  entries: Entries;
  me: PersonId | null;
  meLoaded: boolean;
  onSetMe: (p: PersonId) => void;
  footer?: React.ReactNode;
  onOpen: (id: ModuleId) => void;
}) {
  const [choosing, setChoosing] = useState(false);
  const [dismissed, setDismissedState] = useState(askDismissedThisSession);
  const setDismissed = (v: boolean) => {
    askDismissedThisSession = v;
    setDismissedState(v);
  };
  const askWho = choosing || (meLoaded && me === null && !dismissed);
  const dueSoon = dueSoonCount(entries, toIsoDate(new Date()));
  const tasks = listTasks(entries);
  const missed = missedLastWeek(entries, tasks).length;
  const todo = todoThisWeek(entries, tasks);
  const toBuy = toBuyCount(entries);
  const furnToBuy = furnToBuyCount(entries);
  const remDue = remindersDueSoon(entries, toIsoDate(new Date()));
  const cal = upcomingCounts(entries, toIsoDate(new Date()));
  const calendarText = cal.today > 0 ? `Oggi: ${cal.today} ${cal.today === 1 ? "impegno" : "impegni"}` : cal.week > 0 ? `${cal.week} nei prossimi 7 giorni` : null;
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
                    : id === "calendario" && calendarText
                      ? calendarText
                      : id === "promemoria" && remDue > 0
                        ? `${remDue} da fare a breve`
                        : id === "desideri" && toBuy > 0
                          ? `${toBuy} da prendere`
                          : id === "arredo" && furnToBuy > 0
                            ? `${furnToBuy} da comprare`
                            : description}
              </span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setChoosing(true)}
          className="mt-5 w-full text-center text-xs text-muted"
        >
          {me ? `Questo telefono è di ${me === "antonio" ? "Antonio" : "Gilda"} · Cambia` : "Di chi è questo telefono?"}
        </button>

        {footer}
      </div>

      {askWho ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Di chi è questo telefono?"
          className="fixed inset-0 z-30 grid place-items-center bg-ink/50 p-6"
        >
          <div className="w-full max-w-sm rounded-[24px] bg-surface p-5 shadow-xl">
            <h2 className="text-lg font-extrabold">Di chi è questo telefono?</h2>
            <p className="mt-1 text-sm text-muted">Serve per segnare chi fa le cose, ad esempio chi chiude un compito.</p>
            <div className="mt-4 grid gap-2">
              {(["antonio", "gilda"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    onSetMe(p);
                    setChoosing(false);
                  }}
                  className={`min-h-12 rounded-full text-base font-bold text-white ${p === "antonio" ? "bg-antonio" : "bg-gilda"}`}
                >
                  Sono {p === "antonio" ? "Antonio" : "Gilda"}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setChoosing(false);
                  setDismissed(true);
                }}
                className="min-h-10 text-sm font-semibold text-muted"
              >
                Non ora
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}