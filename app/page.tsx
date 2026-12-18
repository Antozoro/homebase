"use client";

import { useEffect, useState } from "react";
import { BolletteModule } from "@/components/BolletteModule";
import { CasaHome, type ModuleId } from "@/components/CasaHome";
import { CiboModule } from "@/components/CiboModule";
import { PulizieModule } from "@/components/PulizieModule";
import { SpesaModule } from "@/components/SpesaModule";
import { useHousehold } from "@/lib/useHousehold";
import { savePushPerson } from "@/lib/push";
import { useMe } from "@/lib/useMe";

type View = "casa" | ModuleId;

export default function Home() {
  const hs = useHousehold();
  const { me, loaded, setMe } = useMe();
  const [view, setView] = useState<View>("casa");

  // Se questo telefono ha già le notifiche, ricorda di chi è.
  useEffect(() => {
    if (me) void savePushPerson(me);
  }, [me]);

  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col">
      {view === "casa" ? (
        <CasaHome status={hs.status} entries={hs.entries} me={me} meLoaded={loaded} onSetMe={setMe} onOpen={setView} />
      ) : view === "cibo" ? (
        <CiboModule hs={hs} onBack={() => setView("casa")} />
      ) : view === "spesa" ? (
        <SpesaModule hs={hs} onBack={() => setView("casa")} />
      ) : view === "pulizie" ? (
        <PulizieModule hs={hs} me={me} onBack={() => setView("casa")} />
      ) : view === "bollette" ? (
        <BolletteModule hs={hs} onBack={() => setView("casa")} />
      ) : null}
    </div>
  );
}
