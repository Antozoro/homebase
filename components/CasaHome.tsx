"use client";

import Image from "next/image";
import { ChefHat, Receipt, Sparkles } from "lucide-react";
import { SyncBadge } from "@/components/ui";
import type { SyncStatus } from "@/lib/useHousehold";

export type ModuleId = "cibo" | "pulizie" | "bollette";

interface ModuleDef {
  id: ModuleId;
  label: string;
  description: string;
  icon: typeof ChefHat;
  tint: string;
  comingSoon?: boolean;
}

const MODULES: ModuleDef[] = [
  { id: "cibo", label: "Cibo", description: "Piani, cucina e spesa", icon: ChefHat, tint: "#b6694c" },
  { id: "pulizie", label: "Pulizie", description: "In arrivo", icon: Sparkles, tint: "#5a9bb8", comingSoon: true },
  { id: "bollette", label: "Bollette", description: "In arrivo", icon: Receipt, tint: "#8a7465", comingSoon: true },
];

export function CasaHome({ status, onOpen }: { status: SyncStatus; onOpen: (id: ModuleId) => void }) {
  return (
    <div className="relative flex-1 overflow-hidden">
      <div
        className="absolute inset-0 -z-10"
        style={{ background: "linear-gradient(180deg, #bcdce8 0%, #f3dfc4 42%, #f7f0e4 72%)" }}
        aria-hidden
      />

      <div className="px-4 pt-[calc(env(safe-area-inset-top)+1rem)] pb-[calc(env(safe-area-inset-bottom)+1.5rem)]">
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
            <h1 className="text-2xl font-extrabold tracking-tight text-[#4a332a]">Homebase</h1>
            <p className="text-sm text-[#7a6450]">Antonio &amp; Gilda</p>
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
              <span className="text-base font-bold text-[#4a332a]">{label}</span>
              <span className="text-xs text-[#7a6450]">{description}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
