"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff } from "lucide-react";
import { currentSubscription, disablePush, enablePush, pushSupport, VAPID_PUBLIC_KEY, type PushSupport } from "@/lib/push";

type State = "loading" | "off" | "on";

export function NotificationCard() {
  const [support, setSupport] = useState<PushSupport>("unsupported");
  const [state, setState] = useState<State>("loading");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const s = pushSupport();
    setSupport(s);
    if (s !== "ok") return;
    void currentSubscription().then((sub) => setState(sub ? "on" : "off"));
  }, []);

  async function turnOn() {
    setBusy(true);
    setMessage("");
    const res = await enablePush();
    if (res === "ok") setState("on");
    else setMessage(res === "denied" ? "Permesso negato: riattivalo da Impostazioni > Notifiche > Homebase." : "Non sono riuscito ad attivarle. Riprova tra poco.");
    setBusy(false);
  }

  async function turnOff() {
    setBusy(true);
    await disablePush();
    setState("off");
    setBusy(false);
  }

  async function sendTest() {
    setBusy(true);
    setMessage("");
    const sub = await currentSubscription();
    if (!sub) {
      setState("off");
      setBusy(false);
      return;
    }
    try {
      const res = await fetch("/api/push/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint: sub.endpoint }),
      });
      const data = (await res.json()) as { ok: boolean; error?: string };
      setMessage(data.ok ? "Prova inviata: dovrebbe arrivare tra pochi secondi." : (data.error ?? "Invio non riuscito."));
    } catch {
      setMessage("Invio non riuscito.");
    }
    setBusy(false);
  }

  if (!VAPID_PUBLIC_KEY) return null;

  return (
    <div className="mt-6 rounded-[22px] border border-line bg-surface p-4">
      <div className="flex items-center gap-2">
        {state === "on" ? <Bell size={18} aria-hidden /> : <BellOff size={18} className="text-muted" aria-hidden />}
        <h2 className="text-sm font-bold">Notifiche</h2>
      </div>
      {support === "needs-install" ? (
        <p className="mt-2 text-sm text-muted">
          Per attivarle apri Homebase dall&apos;icona sulla schermata Home, non da Safari.
        </p>
      ) : support === "unsupported" ? (
        <p className="mt-2 text-sm text-muted">Questo browser non supporta le notifiche.</p>
      ) : (
        <>
          <p className="mt-2 text-sm text-muted">
            {state === "on"
              ? "Attive su questo telefono: ogni mattina ti avviso delle scadenze."
              : "Ricevi ogni mattina un avviso sulle scadenze: 3 giorni prima, il giorno prima, il giorno stesso e finché sono scadute."}
          </p>
          <div className="mt-3 flex gap-2">
            {state === "on" ? (
              <>
                <button type="button" disabled={busy} onClick={sendTest} className="min-h-11 flex-1 rounded-full bg-ink text-sm font-semibold text-white disabled:opacity-40">
                  Notifica di prova
                </button>
                <button type="button" disabled={busy} onClick={turnOff} className="min-h-11 flex-1 rounded-full border border-line text-sm font-semibold disabled:opacity-40">
                  Disattiva
                </button>
              </>
            ) : (
              <button type="button" disabled={busy || state === "loading"} onClick={turnOn} className="min-h-11 w-full rounded-full bg-ink text-sm font-semibold text-white disabled:opacity-40">
                Attiva le notifiche
              </button>
            )}
          </div>
        </>
      )}
      {message ? <p className="mt-2 text-sm text-muted">{message}</p> : null}
    </div>
  );
}
