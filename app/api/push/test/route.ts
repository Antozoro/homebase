import { createClient } from "@supabase/supabase-js";
import { configureWebPush, webpush } from "@/lib/webpush";

export const dynamic = "force-dynamic";

/** Manda una notifica di prova al telefono che la chiede (deve essere tra quelli registrati). */
export async function POST(request: Request) {
  if (!configureWebPush()) return Response.json({ ok: false, error: "Chiavi VAPID mancanti su Vercel" }, { status: 500 });
  const { endpoint } = (await request.json().catch(() => ({}))) as { endpoint?: string };
  if (!endpoint) return Response.json({ ok: false, error: "Manca il telefono" }, { status: 400 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return Response.json({ ok: false, error: "Supabase non configurato" }, { status: 500 });
  const db = createClient(url, key, { auth: { persistSession: false } });

  const { data } = await db.from("push_subscriptions").select("subscription").eq("endpoint", endpoint).maybeSingle();
  if (!data) return Response.json({ ok: false, error: "Telefono non registrato" }, { status: 404 });
  try {
    await webpush.sendNotification(
      data.subscription,
      JSON.stringify({ title: "Homebase", body: "Le notifiche funzionano 🎉", url: "/" }),
    );
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false, error: "Invio non riuscito" }, { status: 502 });
  }
}
