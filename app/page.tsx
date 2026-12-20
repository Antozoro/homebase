"use client";

import { useEffect, useState } from "react";
import { BolletteModule } from "@/components/BolletteModule";
import { CalendarioModule } from "@/components/CalendarioModule";
import { BackupCard } from "@/components/BackupCard";
import { SyncAlert } from "@/components/SyncAlert";
import { CasaHome, type ModuleId } from "@/components/CasaHome";
import { CiboModule } from "@/components/CiboModule";
import { ArredoModule } from "@/components/ArredoModule";
import { DesideriModule } from "@/components/DesideriModule";
import { PromemoriaModule } from "@/components/PromemoriaModule";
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
      <SyncAlert hs={hs} />
      {view === "casa" ? (
        <CasaHome status={hs.status} entries={hs.entries} me={me} meLoaded={loaded} onSetMe={setMe} onOpen={setView} footer={<BackupCard hs={hs} />} />
      ) : view === "cibo" ? (
        <CiboModule hs={hs} onBack={() => setView("casa")} />
      ) : view === "spesa" ? (
        <SpesaModule hs={hs} onBack={() => setView("casa")} />
      ) : view === "pulizie" ? (
        <PulizieModule hs={hs} me={me} onBack={() => setView("casa")} />
      ) : view === "arredo" ? (
        <ArredoModule hs={hs} me={me} onBack={() => setView("casa")} />
      ) : view === "desideri" ? (
        <DesideriModule hs={hs} me={me} onBack={() => setView("casa")} />
      ) : view === "promemoria" ? (
        <PromemoriaModule hs={hs} me={me} onBack={() => setView("casa")} />
      ) : view === "calendario" ? (
        <CalendarioModule hs={hs} me={me} onBack={() => setView("casa")} />
      ) : view === "bollette" ? (
        <BolletteModule hs={hs} me={me} onBack={() => setView("casa")} />
      ) : null}
    </div>
  );
}
