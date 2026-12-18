"use client";

import { useState } from "react";
import { BolletteModule } from "@/components/BolletteModule";
import { CasaHome, type ModuleId } from "@/components/CasaHome";
import { CiboModule } from "@/components/CiboModule";
import { PulizieModule } from "@/components/PulizieModule";
import { SpesaModule } from "@/components/SpesaModule";
import { useHousehold } from "@/lib/useHousehold";

type View = "casa" | ModuleId;

export default function Home() {
  const hs = useHousehold();
  const [view, setView] = useState<View>("casa");

  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col">
      {view === "casa" ? (
        <CasaHome status={hs.status} entries={hs.entries} onOpen={setView} />
      ) : view === "cibo" ? (
        <CiboModule hs={hs} onBack={() => setView("casa")} />
      ) : view === "spesa" ? (
        <SpesaModule hs={hs} onBack={() => setView("casa")} />
      ) : view === "pulizie" ? (
        <PulizieModule hs={hs} onBack={() => setView("casa")} />
      ) : view === "bollette" ? (
        <BolletteModule hs={hs} onBack={() => setView("casa")} />
      ) : null}
    </div>
  );
}
