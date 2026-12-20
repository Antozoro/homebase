import { ANTONIO_ON_DAYS } from "./config";
import type { DaySnapshot, Entries, EntryValue, MealId, Mode, PersonId } from "./types";
import type { Forced } from "@/utils/menuMatcher";

/* Chiavi dello stato condiviso */
export const keys = {
  mode: (day: number) => `mode:${day}`,
  morning: (person: PersonId, day: number) => `morning:${person}:${day}`,
  alt: (person: PersonId, day: number, menuDay: number, meal: MealId, slotIdx: number) =>
    `alt:${person}:${day}:${menuDay}:${meal}:${slotIdx}`,
  altPrefix: (person: PersonId) => `alt:${person}:`,
  /** Pasto scelto a mano per pranzo o cena (indice del menù del PDF). */
  src: (person: PersonId, day: number, meal: "pranzo" | "cena") => `src:${person}:${day}:${meal}`,
  /** Giorno salvato (bloccato): contiene il giorno com'era al momento del salvataggio. */
  lock: (day: number) => `lock:${day}`,
  /** Codice (in forma cifrata) per modificare i giorni salvati. */
  pin: "pin",
  /** Settimana salvata nella libreria (JSON). */
  week: (id: string) => `wk:${id}`,
  check: (itemKey: string) => `check:${itemKey}`,
  /** Cosa cucinano a pranzo o a cena (testo libero). */
  note: (person: PersonId, day: number, meal: "pranzo" | "cena") => `note:${person}:${day}:${meal}`,
  /** Pasto libero (festa, cena fuori…): non conta nella spesa. */
  free: (person: PersonId, day: number, meal: MealId) => `free:${person}:${day}:${meal}`,
  /** Verdura scelta per un pasto. */
  veg: (person: PersonId, day: number, meal: "pranzo" | "cena") => `veg:${person}:${day}:${meal}`,
  /** Articolo aggiunto a mano alla lista della spesa (non legato al piano). */
  custom: (id: string) => `custom:${id}`,
  /** Nasconde dalla lista della spesa un ingrediente che viene dal menù. */
  hidden: (itemKey: string) => `hide:${itemKey}`,
  /** Settimana (ISO) a cui si riferiscono le spunte attuali della spesa. */
  checkWeek: "check-week",
  /** Scadenza (JSON: nome, importo, data, ripetizione). */
  bill: (id: string) => `bill:${id}`,
  /** Scadenza pagata, riferita a una data precisa (così la ripetizione si azzera da sola). */
  paid: (id: string, date: string) => `paid:${id}:${date}`,
  /** Importo (come testo) al momento del pagamento, per lo storico dei totali. */
  paidAmount: (id: string, date: string) => `paidamt:${id}:${date}`,
  /** Compito di pulizia (JSON: nome, chi, settimana di creazione). */
  task: (id: string) => `task:${id}`,
  /** Impegno del calendario (JSON: titolo, data, ora, chi). */
  event: (id: string) => `event:${id}`,
  /** Promemoria casa (JSON: nome, data, ripetizione). Lo "fatto" usa le stesse chiavi di paid(). */
  reminder: (id: string) => `rem:${id}`,
  /** Desiderio o idea regalo (JSON: nome, per chi, link). */
  wish: (id: string) => `wish:${id}`,
  /** Desiderio preso: true oppure il nome di chi l'ha preso. */
  /** Stanza aggiunta da noi (valore: il nome). */
  room: (slug: string) => `room:${slug}`,
  /** Compiti di pulizia preimpostati già caricati (una volta sola). */
  seedCleaning: "seed:cleaning:v1",
  /** Cosa da comprare per la casa (JSON: nome, stanza, prezzo, link). */
  furn: (id: string) => `furn:${id}`,
  /** Arredo comprato: true oppure il nome di chi l'ha comprato. */
  furnBought: (id: string) => `furnbought:${id}`,
  bought: (id: string) => `bought:${id}`,
  /** Esito di un compito in una settimana: true = fatto, "skip" = lasciato perdere. */
  done: (id: string, week: string) => `done:${id}:${week}`,
};

/** Articoli aggiunti a mano alla lista della spesa. */
export function listCustomItems(entries: Entries): { id: string; name: string }[] {
  const out: { id: string; name: string }[] = [];
  for (const [key, entry] of Object.entries(entries)) {
    if (!key.startsWith("custom:")) continue;
    if (typeof entry.v !== "string" || !entry.v) continue;
    out.push({ id: key.slice("custom:".length), name: entry.v });
  }
  return out;
}

/** true se un ingrediente del menù è stato tolto a mano dalla lista della spesa. */
export function isHiddenItem(entries: Entries, itemKey: string): boolean {
  return getValue(entries, keys.hidden(itemKey)) === true;
}

/** Unisce due stati: per ogni chiave vince il valore più recente. */
export function mergeEntries(a: Entries, b: Entries): Entries {
  const out: Entries = { ...a };
  for (const [key, entry] of Object.entries(b)) {
    const cur = out[key];
    if (!cur || entry.t > cur.t) out[key] = entry;
  }
  return out;
}

export function getValue(entries: Entries, key: string): EntryValue | undefined {
  return entries[key]?.v;
}

/** ON/OFF di Antonio per un giorno (se non impostato: Lun-Gio ON, Ven-Dom OFF). */
export function getMode(entries: Entries, day: number): Mode {
  const v = getValue(entries, keys.mode(day));
  if (v === "ON" || v === "OFF") return v;
  return ANTONIO_ON_DAYS.includes(day) ? "ON" : "OFF";
}

/** true se l'allenamento è al mattino (pranzo e cena si scambiano). */
export function getMorning(entries: Entries, person: PersonId, day: number): boolean {
  return getValue(entries, keys.morning(person, day)) === true;
}

/** Indice dell'alternativa scelta per uno slot (0 = alimento fisso). */
export function getAlt(
  entries: Entries,
  person: PersonId,
  day: number,
  menuDay: number,
  meal: MealId,
  slotIdx: number,
): number {
  const v = getValue(entries, keys.alt(person, day, menuDay, meal, slotIdx));
  return typeof v === "number" && v >= 0 ? v : 0;
}

const numberOrUndefined = (v: EntryValue | undefined) => (typeof v === "number" && v >= 0 ? v : undefined);

/** Il giorno salvato, se c'è. */
export function readSnapshot(entries: Entries, day: number): DaySnapshot | null {
  const raw = getValue(entries, keys.lock(day));
  if (typeof raw !== "string" || !raw) return null;
  try {
    const s = JSON.parse(raw) as DaySnapshot;
    return s && s.v === 1 && Array.isArray(s.antonio) && Array.isArray(s.gilda) ? s : null;
  } catch {
    return null;
  }
}

/** Scelte fatte a mano su quale menù/pasto usare in ogni giorno (i giorni salvati restano com'erano). */
export function forcedPicks(entries: Entries): Forced {
  const days = Array.from({ length: 7 }, (_, d) => d);
  const out: Forced = {
    antonioL: days.map((d) => numberOrUndefined(getValue(entries, keys.src("antonio", d, "pranzo")))),
    antonioD: days.map((d) => numberOrUndefined(getValue(entries, keys.src("antonio", d, "cena")))),
    gildaL: days.map((d) => numberOrUndefined(getValue(entries, keys.src("gilda", d, "pranzo")))),
    gildaD: days.map((d) => numberOrUndefined(getValue(entries, keys.src("gilda", d, "cena")))),
  };
  for (const d of days) {
    const snap = readSnapshot(entries, d);
    if (snap) {
      out.antonioL[d] = snap.aL;
      out.antonioD[d] = snap.aD;
      out.gildaL[d] = snap.gL;
      out.gildaD[d] = snap.gD;
    }
  }
  return out;
}

/** Testo scritto per un pasto (stringa vuota se non c'è nulla). */
export function getText(entries: Entries, key: string): string {
  const v = getValue(entries, key);
  return typeof v === "string" ? v : "";
}
