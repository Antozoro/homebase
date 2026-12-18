import { getValue, keys } from "./entries";
import type { Entries } from "./types";

export type Who = "antonio" | "gilda" | "both";

export const WHO_LABEL: Record<Who, string> = { antonio: "Antonio", gilda: "Gilda", both: "Insieme" };

export interface Task {
  id: string;
  name: string;
  who: Who;
  /** Settimana (ISO) in cui è stato aggiunto: prima di allora non conta come "non fatto". */
  since: string;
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
      out.push({ id: key.slice("task:".length), name: t.name, who, since: typeof t.since === "string" ? t.since : "0000-W00" });
    } catch {
      /* voce rovinata: la salto */
    }
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, "it"));
}

export function serializeTask(t: Omit<Task, "id">): string {
  return JSON.stringify({ name: t.name, who: t.who, since: t.since });
}

export const isDone = (entries: Entries, id: string, week: string) => getValue(entries, keys.done(id, week)) === true;
export const isSkipped = (entries: Entries, id: string, week: string) => getValue(entries, keys.done(id, week)) === "skip";

/** I compiti della settimana scorsa che nessuno ha fatto né messo da parte. */
export function missedLastWeek(entries: Entries, tasks: Task[], now: Date = new Date()): Task[] {
  const prev = prevWeekId(now);
  return tasks.filter((t) => t.since <= prev && !isDone(entries, t.id, prev) && !isSkipped(entries, t.id, prev));
}

/** Quanti compiti restano da fare questa settimana. */
export function todoThisWeek(entries: Entries, tasks: Task[], now: Date = new Date()): number {
  const week = isoWeekId(now);
  return tasks.filter((t) => !isDone(entries, t.id, week)).length;
}
