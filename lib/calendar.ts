import type { Entries } from "./types";
import type { Who } from "./cleaning";

export interface CalEvent {
  id: string;
  title: string;
  /** "AAAA-MM-GG" */
  date: string;
  /** "HH:MM" oppure vuoto se dura tutto il giorno */
  time: string;
  who: Who;
}

export function listEvents(entries: Entries): CalEvent[] {
  const out: CalEvent[] = [];
  for (const [key, entry] of Object.entries(entries)) {
    if (!key.startsWith("event:") || typeof entry.v !== "string" || !entry.v) continue;
    try {
      const e = JSON.parse(entry.v) as Partial<CalEvent>;
      if (typeof e.title !== "string" || !e.title || typeof e.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(e.date)) continue;
      out.push({
        id: key.slice("event:".length),
        title: e.title,
        date: e.date,
        time: typeof e.time === "string" ? e.time : "",
        who: e.who === "antonio" || e.who === "gilda" ? e.who : "both",
      });
    } catch {
      /* voce rovinata: la salto */
    }
  }
  return out.sort((a, b) => (a.date + (a.time || "00:00")).localeCompare(b.date + (b.time || "00:00")) || a.title.localeCompare(b.title, "it"));
}

export function serializeEvent(e: Omit<CalEvent, "id">): string {
  return JSON.stringify({ title: e.title, date: e.date, time: e.time, who: e.who });
}

const pad = (n: number) => String(n).padStart(2, "0");

export function isoOf(y: number, m0: number, d: number): string {
  return `${y}-${pad(m0 + 1)}-${pad(d)}`;
}

function dayNumber(s: string): number {
  const [y, m, d] = s.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
}

/** "Oggi", "Domani", altrimenti "lun 22 dic". */
export function dayLabel(date: string, today: string): string {
  const diff = dayNumber(date) - dayNumber(today);
  if (diff === 0) return "Oggi";
  if (diff === 1) return "Domani";
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("it-IT", { weekday: "short", day: "numeric", month: "short" });
}

/** Quanti impegni ci sono oggi e nei prossimi 7 giorni. */
export function upcomingCounts(entries: Entries, today: string): { today: number; week: number } {
  const t = dayNumber(today);
  let todayN = 0;
  let weekN = 0;
  for (const e of listEvents(entries)) {
    const d = dayNumber(e.date) - t;
    if (d === 0) todayN++;
    if (d >= 0 && d <= 7) weekN++;
  }
  return { today: todayN, week: weekN };
}
