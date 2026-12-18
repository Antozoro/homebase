import type { Entries, EntryValue } from "./types";

export interface BackupFile {
  app: "homebase";
  version: 1;
  exportedAt: string;
  entries: Entries;
}

export function buildBackup(entries: Entries): BackupFile {
  return { app: "homebase", version: 1, exportedAt: new Date().toISOString(), entries };
}

export function backupFileName(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `homebase-backup-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.json`;
}

function isValue(v: unknown): v is EntryValue {
  return v === null || typeof v === "string" || typeof v === "boolean";
}

/** Legge un file di backup. Restituisce le voci valide oppure un messaggio d'errore. */
export function parseBackup(text: string): { ok: true; entries: [string, EntryValue][] } | { ok: false; error: string } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: "Il file non è un backup valido." };
  }
  const b = data as Partial<BackupFile> | null;
  if (!b || b.app !== "homebase" || !b.entries || typeof b.entries !== "object") {
    return { ok: false, error: "Questo file non sembra un backup di Homebase." };
  }
  const out: [string, EntryValue][] = [];
  for (const [key, entry] of Object.entries(b.entries)) {
    if (entry && typeof entry === "object" && "v" in entry && isValue((entry as { v: unknown }).v)) {
      out.push([key, (entry as { v: EntryValue }).v]);
    }
  }
  if (out.length === 0) return { ok: false, error: "Il backup è vuoto." };
  return { ok: true, entries: out };
}
