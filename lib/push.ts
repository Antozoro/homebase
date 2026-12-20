import { supabase } from "./supabase";
import { readStoredMe } from "./useMe";
import type { PersonId } from "./types";

export const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export type PushSupport = "ok" | "needs-install" | "unsupported";

/** Su iPhone le notifiche funzionano solo se l'app è aperta dalla schermata Home. */
export function pushSupport(): PushSupport {
  if (typeof window === "undefined") return "unsupported";
  const standalone =
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  if (ios && !standalone) return "needs-install";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  return "ok";
}

async function registration(): Promise<ServiceWorkerRegistration> {
  await navigator.serviceWorker.register("/sw.js");
  return navigator.serviceWorker.ready;
}

/** La sottoscrizione di questo telefono, se già attiva. */
export async function currentSubscription(): Promise<PushSubscription | null> {
  if (pushSupport() !== "ok") return null;
  const reg = await registration();
  return reg.pushManager.getSubscription();
}

export type EnableResult = "ok" | "denied" | "error";

/** Va chiamata da un tocco dell'utente (richiesta di iOS). */
export async function enablePush(): Promise<EnableResult> {
  try {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") return "denied";
    const reg = await registration();
    const sub =
      (await reg.pushManager.getSubscription()) ??
      (await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      }));
    if (!supabase) return "error";
    const { error } = await supabase
      .from("push_subscriptions")
      .upsert({ endpoint: sub.endpoint, subscription: sub.toJSON(), person: readStoredMe() });
    return error ? "error" : "ok";
  } catch {
    return "error";
  }
}

export async function disablePush(): Promise<void> {
  const sub = await currentSubscription();
  if (!sub) return;
  await supabase?.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
  await sub.unsubscribe();
}

/** Aggiorna di chi è questo telefono nella sottoscrizione già attiva (se c'è). */
export async function savePushPerson(person: PersonId): Promise<void> {
  try {
    const sub = await currentSubscription();
    if (!sub || !supabase) return;
    await supabase.from("push_subscriptions").update({ person }).eq("endpoint", sub.endpoint);
  } catch {
    /* non è grave: si riprova alla prossima apertura */
  }
}

/** Avvisa l'altro che hai chiuso un compito di pulizia. Non blocca nulla se fallisce. */
export function notifyCleaningDone(from: PersonId, task: string, caughtUp = false): void {
  void fetch("/api/push/notify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ from, task, caughtUp }),
  }).catch(() => {});
}

/** Avvisa l'altro che hai completato una stanza, con il riepilogo di chi ha fatto cosa. */
export function notifyRoomDone(from: PersonId, room: string, counts: { antonio: number; gilda: number }): void {
  void fetch("/api/push/notify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ from, room, counts }),
  }).catch(() => {});
}

export type EventKind =
  | "bill_added"
  | "bill_paid"
  | "reminder_added"
  | "reminder_done"
  | "event_added"
  | "wish_added"
  | "wish_bought"
  | "furn_added"
  | "furn_bought";

/** Avvisa l'altro di una novità (voce aggiunta, bolletta pagata…). Non blocca nulla se fallisce. */
export function notifyEvent(from: PersonId | null, kind: EventKind, title: string): void {
  if (!from) return;
  void fetch("/api/push/notify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ from, kind, task: title }),
  }).catch(() => {});
}
