import webpush from "web-push";

/** Imposta le chiavi (variabili su Vercel). Restituisce false se mancano. */
export function configureWebPush(): boolean {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT ?? "mailto:homebase@example.com", pub, priv);
  return true;
}

export { webpush };
