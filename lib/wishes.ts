import { getValue, keys } from "./entries";
import type { Entries } from "./types";

export interface Wish {
  id: string;
  title: string;
  /** Per chi è (testo libero, es. "Mamma"). Vuoto = per noi. */
  forWhom: string;
  link: string;
}

export function listWishes(entries: Entries): Wish[] {
  const out: Wish[] = [];
  for (const [key, entry] of Object.entries(entries)) {
    if (!key.startsWith("wish:") || typeof entry.v !== "string" || !entry.v) continue;
    try {
      const w = JSON.parse(entry.v) as Partial<Wish>;
      if (typeof w.title !== "string" || !w.title) continue;
      out.push({
        id: key.slice("wish:".length),
        title: w.title,
        forWhom: typeof w.forWhom === "string" ? w.forWhom : "",
        link: typeof w.link === "string" ? w.link : "",
      });
    } catch {
      /* voce rovinata: la salto */
    }
  }
  return out.sort((a, b) => a.title.localeCompare(b.title, "it"));
}

export function serializeWish(w: Omit<Wish, "id">): string {
  return JSON.stringify({ title: w.title, forWhom: w.forWhom, link: w.link });
}

export function isBought(entries: Entries, id: string): boolean {
  const v = getValue(entries, keys.bought(id));
  return v === true || v === "antonio" || v === "gilda";
}

export function boughtBy(entries: Entries, id: string): "antonio" | "gilda" | undefined {
  const v = getValue(entries, keys.bought(id));
  return v === "antonio" || v === "gilda" ? v : undefined;
}

/** Un link sicuro da aprire: solo http/https, aggiungendo https:// se manca. Altrimenti null. */
export function safeUrl(raw: string): string | null {
  const t = raw.trim();
  if (!t) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export function toBuyCount(entries: Entries): number {
  return listWishes(entries).filter((w) => !isBought(entries, w.id)).length;
}
