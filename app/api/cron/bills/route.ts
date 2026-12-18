import { createClient } from "@supabase/supabase-js";
import { buildCareReminders, buildReminders, listBillItems, listReminderItems, todayInRome } from "@/lib/bills";
import { listTasks, missedLastWeek, todoThisWeek } from "@/lib/cleaning";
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
  const now = new Date();
  const today = todayInRome(now);
  const rows = subs.data ?? [];

  async function sendAll(payload: string): Promise<number> {
    let sent = 0;
    for (const row of rows) {
      try {
        await webpush.sendNotification(row.subscription, payload);
        sent++;
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) await db.from("push_subscriptions").delete().eq("endpoint", row.endpoint);
      }
    }
    return sent;
  }

  // 1) Scadenze
  const lines = buildReminders(listBillItems(entries, today), today);
  let billsSent = 0;
  if (lines.length > 0) {
    billsSent = await sendAll(
      JSON.stringify({ title: lines.length === 1 ? "Scadenza" : `${lines.length} scadenze`, body: lines.join("\n"), url: "/" }),
    );
  }

  // 1b) Promemoria casa
  const careLines = buildCareReminders(listReminderItems(entries, today), today);
  let remindersSent = 0;
  if (careLines.length > 0) {
    remindersSent = await sendAll(
      JSON.stringify({ title: careLines.length === 1 ? "Promemoria" : `${careLines.length} promemoria`, body: careLines.join("\n"), url: "/" }),
    );
  }

  // 2) Il lunedì: pulizie non fatte la settimana scorsa e compiti della nuova
  let cleaningSent = 0;
  const isMonday = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Rome", weekday: "short" }).format(now) === "Mon";
  if (isMonday) {
    const tasks = listTasks(entries);
    const todo = todoThisWeek(entries, tasks, now);
    if (tasks.length > 0 && todo > 0) {
      const missed = missedLastWeek(entries, tasks, now);
      const missedText =
        missed.length === 0 ? "Niente rimasto indietro 🎉" : `Non fatti la scorsa settimana: ${missed.map((t) => t.name).join(", ")}`;
      cleaningSent = await sendAll(
        JSON.stringify({
          title: "Pulizie: nuova settimana",
          body: `${todo} ${todo === 1 ? "compito" : "compiti"} questa settimana. ${missedText}`,
          url: "/",
        }),
      );
    }
  }

  return Response.json({ ok: true, billsSent, remindersSent, cleaningSent, isMonday, lines, careLines });
}
