import { getValue, keys } from "./entries";
import type { Entries } from "./types";

export type Who = "antonio" | "gilda" | "both";

export const WHO_LABEL: Record<Who, string> = { antonio: "Antonio", gilda: "Gilda", both: "Insieme" };

export const ROOMS = ["Cucina", "Studio", "Camera da letto", "Salone", "Ingresso/corridoio", "Bagno"] as const;
export const NO_ROOM = "Altro";

export interface Task {
  id: string;
  name: string;
  who: Who;
  /** Stanza (una di ROOMS); vuoto = senza stanza. */
  room: string;
  /** Settimana (ISO) in cui è stato aggiunto: prima di allora non conta come "non fatto". */
  since: string;
  /** Ogni quante settimane torna: 1 = settimanale, 2 = quindicinale. */
  every: 1 | 2;
  /** Numero della settimana (vedi weekIndex) da cui si conta per i quindicinali. */
  anchor: number;
}

/** Numero progressivo della settimana (Lun-Dom) a cui appartiene la data. */
export function weekIndex(d: Date = new Date()): number {
  const monday = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
  return Math.floor(monday / (7 * 86400000));
}

/** true se il compito va fatto nella settimana della data indicata. */
export function isDueIn(t: Task, d: Date = new Date()): boolean {
  if (t.every === 1) return true;
  return (((weekIndex(d) - t.anchor) % 2) + 2) % 2 === 0;
}

/** Identificatore di settimana ISO (Lun-Dom), es. "2026-W51". */
export function isoWeekId(d: Date = new Date()): string {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - dayNum + 3);
  const firstThursday = new Date(Date.UTC(date.getUTCFullYear(), 0, 4));
  const firstDayNum = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - firstDayNum + 3);
  const weekNum = 1 + Math.round((date.getTime() - firstThursday.getTime()) / (7 * 86400000));
  return `${date.getUTCFullYear()}-W${String(weekNum).padStart(2, "0")}`;
}

export function prevWeekId(d: Date = new Date()): string {
  const x = new Date(d);
  x.setDate(x.getDate() - 7);
  return isoWeekId(x);
}

export function listTasks(entries: Entries): Task[] {
  const out: Task[] = [];
  for (const [key, entry] of Object.entries(entries)) {
    if (!key.startsWith("task:") || typeof entry.v !== "string" || !entry.v) continue;
    try {
      const t = JSON.parse(entry.v) as Partial<Task>;
      if (typeof t.name !== "string" || !t.name) continue;
      const who: Who = t.who === "antonio" || t.who === "gilda" ? t.who : "both";
      out.push({
        id: key.slice("task:".length),
        name: t.name,
        who,
        room: typeof t.room === "string" ? t.room.trim() : "",
        since: typeof t.since === "string" ? t.since : "0000-W00",
        every: t.every === 2 ? 2 : 1,
        anchor: typeof t.anchor === "number" ? t.anchor : 0,
      });
    } catch {
      /* voce rovinata: la salto */
    }
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, "it"));
}

export function serializeTask(t: Omit<Task, "id">): string {
  return JSON.stringify({ name: t.name, who: t.who, room: t.room, since: t.since, every: t.every, anchor: t.anchor });
}

/** Fatto: true (senza nome, dati vecchi) oppure il nome di chi l'ha fatto. */
export function isDone(entries: Entries, id: string, week: string): boolean {
  const v = getValue(entries, keys.done(id, week));
  return v === true || v === "antonio" || v === "gilda";
}

/** Chi ha fatto il compito in quella settimana, se si sa. */
export function doneBy(entries: Entries, id: string, week: string): "antonio" | "gilda" | undefined {
  const v = getValue(entries, keys.done(id, week));
  return v === "antonio" || v === "gilda" ? v : undefined;
}
export const isSkipped = (entries: Entries, id: string, week: string) => getValue(entries, keys.done(id, week)) === "skip";

/** I compiti della settimana scorsa che nessuno ha fatto né messo da parte. */
export function missedLastWeek(entries: Entries, tasks: Task[], now: Date = new Date()): Task[] {
  const prev = prevWeekId(now);
  const prevDate = new Date(now);
  prevDate.setDate(prevDate.getDate() - 7);
  return tasks.filter((t) => t.since <= prev && isDueIn(t, prevDate) && !isDone(entries, t.id, prev) && !isSkipped(entries, t.id, prev));
}

/** Quanti compiti restano da fare questa settimana. */
export function todoThisWeek(entries: Entries, tasks: Task[], now: Date = new Date()): number {
  const week = isoWeekId(now);
  return tasks.filter((t) => isDueIn(t, now) && !isDone(entries, t.id, week)).length;
}

/** Quanti compiti ha chiuso ciascuno in una settimana (solo quelli con il nome di chi li ha fatti). */
export function doneCounts(entries: Entries, tasks: Task[], week: string): { antonio: number; gilda: number } {
  const out = { antonio: 0, gilda: 0 };
  for (const t of tasks) {
    const who = doneBy(entries, t.id, week);
    if (who) out[who]++;
  }
  return out;
}

/** Stanze aggiunte da noi (nome), in ordine alfabetico. */
export function listCustomRooms(entries: Entries): { slug: string; name: string }[] {
  const out: { slug: string; name: string }[] = [];
  for (const [key, entry] of Object.entries(entries)) {
    if (!key.startsWith("room:") || typeof entry.v !== "string" || !entry.v.trim()) continue;
    const name = entry.v.trim();
    if ((ROOMS as readonly string[]).some((r) => r.toLowerCase() === name.toLowerCase())) continue;
    out.push({ slug: key.slice("room:".length), name });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, "it"));
}

/** Tutte le stanze scegliibili: quelle di base e poi le nostre. */
export function allRooms(entries: Entries): string[] {
  return [...ROOMS, ...listCustomRooms(entries).map((r) => r.name)];
}

/** Identificatore stabile per una stanza nuova (così due telefoni non creano doppioni). */
export function roomSlug(name: string): string {
  return name.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "stanza";
}

/** Stanze presenti nei compiti: prima quelle di base, poi le nostre, "Altro" (senza stanza) in fondo. */
export function roomsOf(tasks: Task[], rooms: string[] = [...ROOMS]): string[] {
  const present = new Set(tasks.map((t) => t.room || NO_ROOM));
  const known = [...rooms, NO_ROOM];
  const extra = [...present].filter((r) => !known.includes(r)).sort((a, b) => a.localeCompare(b, "it"));
  return [...rooms, ...extra, NO_ROOM].filter((r) => present.has(r));
}

/** Compiti consigliati: [stanza, nome, ogni quante settimane]. */
const SEED: [string, string, 1 | 2][] = [
  ["Cucina", "Piano cottura", 1],
  ["Cucina", "Lavello e rubinetto", 1],
  ["Cucina", "Pavimento", 1],
  ["Cucina", "Buttare la spazzatura", 1],
  ["Cucina", "Frontali e ante", 2],
  ["Cucina", "Frigorifero (dentro)", 2],
  ["Cucina", "Forno", 2],
  ["Studio", "Polvere su scrivania e mensole", 1],
  ["Studio", "Pavimento", 1],
  ["Studio", "Pulire schermi e tastiera", 2],
  ["Camera da letto", "Cambiare le lenzuola", 1],
  ["Camera da letto", "Polvere", 1],
  ["Camera da letto", "Pavimento", 1],
  ["Camera da letto", "Porta interna", 2],
  ["Salone", "Polvere", 1],
  ["Salone", "Pavimento", 1],
  ["Salone", "Aspirare il divano", 2],
  ["Salone", "Specchi e vetri", 2],
  ["Ingresso/corridoio", "Pavimento", 1],
  ["Ingresso/corridoio", "Polvere", 1],
  ["Ingresso/corridoio", "Porta interna", 2],
  ["Ingresso/corridoio", "Porta d'ingresso e maniglie", 2],
  ["Bagno", "Sanitari", 1],
  ["Bagno", "Lavandino e rubinetti", 1],
  ["Bagno", "Doccia", 1],
  ["Bagno", "Specchio", 1],
  ["Bagno", "Pavimento", 1],
  ["Bagno", "Buttare la spazzatura", 1],
];

/**
 * Voci da scrivere per caricare i compiti consigliati. Gli id sono fissi, così se due telefoni
 * li caricano insieme non nascono doppioni. I quindicinali si alternano per non cadere tutti nella stessa settimana.
 */
export function seedTaskEntries(week: string, thisWeekIndex: number): [string, string][] {
  let biweekly = 0;
  return SEED.map(([room, name, every], i) => {
    const anchor = thisWeekIndex + (every === 2 ? biweekly++ % 2 : 0);
    const id = `seed${String(i + 1).padStart(2, "0")}`;
    return [keys.task(id), serializeTask({ name, who: "both", room, since: week, every, anchor })];
  });
}

/**
 * Se spuntando `justId` (fatto da `by`) la stanza risulta completa questa settimana,
 * restituisce quanti compiti hanno chiuso Antonio e Gilda; altrimenti null.
 * `dueTasks` sono i compiti in programma questa settimana.
 */
export function roomCompletedBy(
  entries: Entries,
  dueTasks: Task[],
  room: string,
  week: string,
  justId: string,
  by: "antonio" | "gilda",
): { antonio: number; gilda: number } | null {
  const inRoom = dueTasks.filter((t) => t.room === room);
  if (inRoom.length === 0) return null;
  const counts = { antonio: 0, gilda: 0 };
  for (const t of inRoom) {
    const who = t.id === justId ? by : doneBy(entries, t.id, week);
    if (t.id !== justId && !isDone(entries, t.id, week)) return null;
    if (who === "antonio" || who === "gilda") counts[who]++;
  }
  return counts;
}
