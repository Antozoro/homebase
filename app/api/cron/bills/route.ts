import { createClient } from "@supabase/supabase-js";
import { buildReminders, listBillItems, todayInRome } from "@/lib/bills";
import { HOUSEHOLD_ID } from "@/lib/config";
import type { Entries } from "@/lib/types";
import { configureWebPush, webpush } from "@/lib/webpush";

export const dynamic = "force-dynamic";

/** Ogni mattina: se ci sono scadenze da ricordare, manda una notifica a tutti i telefoni registrati. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Non autorizzato", { status: 401 });
  }
  if (!configureWebPush()) return Response.json({ ok: false, error: "Chiavi VAPID mancanti" }, { status: 500 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return Response.json({ ok: false, error: "Supabase non configurato" }, { status: 500 });
  const db = createClient(url, key, { auth: { persistSession: false } });

  const [state, subs] = await Promise.all([
    db.from("household_state").select("state").eq("id", HOUSEHOLD_ID).maybeSingle(),
    db.from("push_subscriptions").select("endpoint, subscription"),
  ]);
  if (state.error || subs.error) return Response.json({ ok: false, error: "Lettura dati fallita" }, { status: 500 });

  const entries = ((state.data?.state as { entries?: Entries } | null)?.entries ?? {}) as Entries;
  const today = todayInRome();
  const lines = buildReminders(listBillItems(entries, today), today);
  if (lines.length === 0) return Response.json({ ok: true, sent: 0, reason: "nessuna scadenza da ricordare" });

  const payload = JSON.stringify({
    title: lines.length === 1 ? "Scadenza" : `${lines.length} scadenze`,
    body: lines.join("\n"),
    url: "/",
  });

  let sent = 0;
  for (const row of subs.data ?? []) {
    try {
      await webpush.sendNotification(row.subscription, payload);
      sent++;
    } catch (err) {
      const status = (err as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) await db.from("push_subscriptions").delete().eq("endpoint", row.endpoint);
    }
  }
  return Response.json({ ok: true, sent, lines });
}
