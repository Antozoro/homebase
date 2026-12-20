import { createClient } from "@supabase/supabase-js";
import { configureWebPush, webpush } from "@/lib/webpush";

export const dynamic = "force-dynamic";

const NAME = { antonio: "Antonio", gilda: "Gilda" } as const;

/** Eventi generici: testo della notifica (il nome dell'autore e il titolo vengono aggiunti dopo). */
const EVENT_TEXT: Record<string, string> = {
  bill_added: "🧾 {who} ha aggiunto una bolletta: {title}",
  bill_paid: "✅ {who} ha pagato: {title}",
  reminder_added: "🔔 {who} ha aggiunto un promemoria: {title}",
  reminder_done: "✅ {who} ha fatto: {title}",
  event_added: "📅 {who} ha aggiunto un evento: {title}",
  wish_added: "🎁 {who} ha aggiunto un desiderio: {title}",
  wish_bought: "🎁 {who} ha preso: {title}",
  furn_added: "🛋️ {who} ha aggiunto in Cose per casa: {title}",
  furn_bought: "🛋️ {who} ha comprato: {title}",
};

/** Quando uno chiude un compito senza stanza, o completa una stanza, avvisa i telefoni dell'altro. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    from?: string;
    task?: string;
    caughtUp?: boolean;
    room?: string;
    kind?: string;
    counts?: { antonio?: number; gilda?: number };
  };
  const from = body.from === "antonio" || body.from === "gilda" ? body.from : null;
  const task = typeof body.task === "string" ? body.task.trim().slice(0, 80) : "";
  const room = typeof body.room === "string" ? body.room.trim().slice(0, 40) : "";
  const num = (n: unknown) => (typeof n === "number" && Number.isFinite(n) ? Math.max(0, Math.min(99, Math.floor(n))) : 0);
  const kindText = typeof body.kind === "string" ? EVENT_TEXT[body.kind] : undefined;
  if (!from || (!task && !room) || (body.kind !== undefined && !kindText)) return Response.json({ ok: false, error: "Richiesta non valida" }, { status: 400 });
  if (!configureWebPush()) return Response.json({ ok: false, error: "Chiavi VAPID mancanti" }, { status: 500 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return Response.json({ ok: false, error: "Supabase non configurato" }, { status: 500 });
  const db = createClient(url, key, { auth: { persistSession: false } });

  const other = from === "antonio" ? "gilda" : "antonio";
  const { data, error } = await db.from("push_subscriptions").select("endpoint, subscription").eq("person", other);
  if (error) return Response.json({ ok: false, error: "Lettura fallita" }, { status: 500 });

  const payload = JSON.stringify({
    title: "Homebase",
    body: kindText
      ? kindText.replace("{who}", NAME[from]).replace("{title}", task)
      : room
      ? `🧽 Stanza completata: ${room} · ${NAME[from]} ${num(body.counts?.[from])} vs ${NAME[other]} ${num(body.counts?.[other])}`
      : body.caughtUp
        ? `🧽 ${NAME[from]} ha recuperato: ${task}`
        : `🧽 ${NAME[from]} ha fatto: ${task}`,
    url: "/",
  });

  let sent = 0;
  for (const row of data ?? []) {
    try {
      await webpush.sendNotification(row.subscription, payload);
      sent++;
    } catch (err) {
      const status = (err as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) await db.from("push_subscriptions").delete().eq("endpoint", row.endpoint);
    }
  }
  return Response.json({ ok: true, sent });
}
