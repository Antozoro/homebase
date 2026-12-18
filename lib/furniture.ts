import { getValue, keys } from "./entries";
import type { Entries } from "./types";

export interface FurnItem {
  id: string;
  title: string;
  room: string;
  /** Prezzo stimato in euro, null se non indicato. */
  price: number | null;
  link: string;
}

export const DEFAULT_ROOMS = ["Salotto", "Cucina", "Camera", "Bagno", "Ingresso", "Balcone"];
export const NO_ROOM = "Senza stanza";

/** Legge "1.299,90", "89,5", "89.5" o "89" → numero; altrimenti null. */
export function parsePrice(raw: string): number | null {
  let t = raw.replace(/[^0-9.,]/g, "");
  if (!t) return null;
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export function listFurniture(entries: Entries): FurnItem[] {
  const out: FurnItem[] = [];
  for (const [key, entry] of Object.entries(entries)) {
    if (!key.startsWith("furn:") || typeof entry.v !== "string" || !entry.v) continue;
    try {
      const f = JSON.parse(entry.v) as Partial<FurnItem>;
      if (typeof f.title !== "string" || !f.title) continue;
      out.push({
        id: key.slice("furn:".length),
        title: f.title,
        room: typeof f.room === "string" ? f.room : "",
        price: typeof f.price === "number" && Number.isFinite(f.price) ? f.price : null,
        link: typeof f.link === "string" ? f.link : "",
      });
    } catch {
      /* voce rovinata: la salto */
    }
  }
  return out.sort((a, b) => a.title.localeCompare(b.title, "it"));
}

export function serializeFurn(f: Omit<FurnItem, "id">): string {
  return JSON.stringify({ title: f.title, room: f.room, price: f.price, link: f.link });
}

export function isFurnBought(entries: Entries, id: string): boolean {
  const v = getValue(entries, keys.furnBought(id));
  return v === true || v === "antonio" || v === "gilda";
}

export function furnBoughtBy(entries: Entries, id: string): "antonio" | "gilda" | undefined {
  const v = getValue(entries, keys.furnBought(id));
  return v === "antonio" || v === "gilda" ? v : undefined;
}

export function furnToBuyCount(entries: Entries): number {
  return listFurniture(entries).filter((f) => !isFurnBought(entries, f.id)).length;
}

/** Stanze in ordine: prima quelle di default, poi le altre, "Senza stanza" in fondo. */
export function roomOrder(rooms: string[]): string[] {
  const uniq = [...new Set(rooms.map((r) => r.trim() || NO_ROOM))];
  const rank = (r: string) => (r === NO_ROOM ? 1000 : DEFAULT_ROOMS.indexOf(r) >= 0 ? DEFAULT_ROOMS.indexOf(r) : 100);
  return uniq.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b, "it"));
}
