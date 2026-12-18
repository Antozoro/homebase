import { getValue, keys } from "./entries";
import type { Entries } from "./types";

export type Repeat = "once" | "monthly" | "bimonthly" | "quarterly" | "yearly";

export const REPEATS: { id: Repeat; label: string; months: number }[] = [
  { id: "once", label: "Una volta sola", months: 0 },
  { id: "monthly", label: "Ogni mese", months: 1 },
  { id: "bimonthly", label: "Ogni 2 mesi", months: 2 },
  { id: "quarterly", label: "Ogni 3 mesi", months: 3 },
  { id: "yearly", label: "Ogni anno", months: 12 },
];

export interface Bill {
  id: string;
  name: string;
  amount?: number;
  /** Prima scadenza, "AAAA-MM-GG". */
  date: string;
  repeat: Repeat;
}

export interface BillItem {
  bill: Bill;
  /** Data della scadenza che sta davanti adesso. */
  due: string;
  paid: boolean;
}

const pad = (n: number) => String(n).padStart(2, "0");

export function toIsoDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function parts(s: string): [number, number, number] {
  const [y, m, d] = s.split("-").map(Number);
  return [y, m, d];
}

/** Giorni dal 1 gennaio 1970 (solo per fare differenze tra date). */
function dayNumber(s: string): number {
  const [y, m, d] = parts(s);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
}

export function daysUntil(due: string, today: string): number {
  return dayNumber(due) - dayNumber(today);
}

/** Scadenza numero n di una ripetizione (la 0 è la prima). Il giorno si adatta ai mesi corti. */
function occurrence(bill: Bill, n: number): string {
  const step = REPEATS.find((r) => r.id === bill.repeat)?.months ?? 0;
  const [y, m, d] = parts(bill.date);
  const total = m - 1 + n * step;
  const yy = y + Math.floor(total / 12);
  const mm = total % 12;
  const last = new Date(yy, mm + 1, 0).getDate();
  return `${yy}-${pad(mm + 1)}-${pad(Math.min(d, last))}`;
}

export function listBills(entries: Entries, prefix = "bill:"): Bill[] {
  const out: Bill[] = [];
  for (const [key, entry] of Object.entries(entries)) {
    if (!key.startsWith(prefix) || typeof entry.v !== "string" || !entry.v) continue;
    try {
      const b = JSON.parse(entry.v) as Omit<Bill, "id">;
      if (typeof b.name !== "string" || typeof b.date !== "string" || !REPEATS.some((r) => r.id === b.repeat)) continue;
      out.push({
        id: key.slice(prefix.length),
        name: b.name,
        amount: typeof b.amount === "number" ? b.amount : undefined,
        date: b.date,
        repeat: b.repeat,
      });
    } catch {
      /* voce rovinata: la salto */
    }
  }
  return out;
}

export function serializeBill(b: Omit<Bill, "id">): string {
  return JSON.stringify({ name: b.name, amount: b.amount, date: b.date, repeat: b.repeat });
}

/**
 * La scadenza da mostrare adesso per una voce:
 * - una tantum: la sua data;
 * - ricorrente: l'ultima passata se non è pagata (in ritardo), altrimenti la prossima.
 *   Se l'hai pagata nel mese in corso resta visibile come "pagata" fino al mese dopo.
 */
export function currentItem(bill: Bill, entries: Entries, today: string): BillItem {
  const isPaid = (date: string) => getValue(entries, keys.paid(bill.id, date)) === true;
  if (bill.repeat === "once") return { bill, due: bill.date, paid: isPaid(bill.date) };

  const step = REPEATS.find((r) => r.id === bill.repeat)!.months;
  const [by, bm] = parts(bill.date);
  const [ty, tm] = parts(today);
  let n = Math.max(0, Math.floor(((ty - by) * 12 + (tm - bm)) / step));
  while (n > 0 && occurrence(bill, n) > today) n--;
  while (occurrence(bill, n + 1) <= today) n++;

  const cur = occurrence(bill, n);
  if (cur > today) return { bill, due: cur, paid: isPaid(cur) };
  if (!isPaid(cur)) return { bill, due: cur, paid: false };
  const sameMonth = cur.slice(0, 7) === today.slice(0, 7);
  if (sameMonth) return { bill, due: cur, paid: true };
  const next = occurrence(bill, n + 1);
  return { bill, due: next, paid: isPaid(next) };
}

export function listBillItems(entries: Entries, today: string, prefix = "bill:"): BillItem[] {
  return listBills(entries, prefix).map((b) => currentItem(b, entries, today));
}

/** I promemoria della casa (stessa logica delle scadenze, senza importo). */
export function listReminderItems(entries: Entries, today: string): BillItem[] {
  return listBillItems(entries, today, "rem:");
}

/** Quanti promemoria sono in ritardo o cadono nei prossimi 30 giorni. */
export function remindersDueSoon(entries: Entries, today: string): number {
  return listReminderItems(entries, today).filter((i) => !i.paid && daysUntil(i.due, today) <= 30).length;
}

/** Le righe per la notifica del mattino: in ritardo, oggi, domani e 3, 7 e 14 giorni prima. */
export function buildCareReminders(items: BillItem[], today: string): string[] {
  const lines: { n: number; text: string }[] = [];
  for (const item of items) {
    if (item.paid) continue;
    const n = daysUntil(item.due, today);
    let when: string | null = null;
    if (n < 0) when = n === -1 ? "era ieri" : `è in ritardo di ${-n} giorni`;
    else if (n === 0) when = "è oggi";
    else if (n === 1) when = "è domani";
    else if (n === 3 || n === 7 || n === 14) when = `è tra ${n} giorni`;
    if (when) lines.push({ n, text: `${item.bill.name} ${when}` });
  }
  return lines.sort((a, b) => a.n - b.n).map((l) => l.text);
}

/** Quante scadenze non pagate sono scadute o cadono nei prossimi 30 giorni. */
export function dueSoonCount(entries: Entries, today: string): number {
  return listBillItems(entries, today).filter((i) => !i.paid && daysUntil(i.due, today) <= 30).length;
}

/** Oggi in Italia, "AAAA-MM-GG" (il server di Vercel lavora in UTC). */
export function todayInRome(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/**
 * Le righe da mettere nella notifica del mattino: scadute (ogni giorno finché non le paghi),
 * in scadenza oggi, domani e tra 3 giorni.
 */
export function buildReminders(items: BillItem[], today: string): string[] {
  const lines: { n: number; text: string }[] = [];
  for (const item of items) {
    if (item.paid) continue;
    const n = daysUntil(item.due, today);
    const amount = item.bill.amount != null ? ` (${item.bill.amount.toLocaleString("it-IT", { style: "currency", currency: "EUR" })})` : "";
    let when: string | null = null;
    if (n < 0) when = n === -1 ? "è scaduta ieri" : `è scaduta da ${-n} giorni`;
    else if (n === 0) when = "scade oggi";
    else if (n === 1) when = "scade domani";
    else if (n === 3) when = "scade tra 3 giorni";
    if (when) lines.push({ n, text: `${item.bill.name}${amount} ${when}` });
  }
  return lines.sort((a, b) => a.n - b.n).map((l) => l.text);
}

export interface PaidTotals {
  /** "AAAA-MM" → totale pagato in quel mese (in base al mese di scadenza). */
  byMonth: Record<string, number>;
  /** Anni per cui c'è almeno un pagamento. */
  years: number[];
}

/** Somma di tutto ciò che è stato segnato come pagato, per mese e per anno. */
export function paidTotals(entries: Entries): PaidTotals {
  const bills = new Map(listBills(entries).map((b) => [b.id, b]));
  const byMonth: Record<string, number> = {};
  for (const [key, entry] of Object.entries(entries)) {
    if (!key.startsWith("paid:") || entry.v !== true) continue;
    const date = key.slice(-10);
    const id = key.slice("paid:".length, key.length - 11);
    const snap = getValue(entries, keys.paidAmount(id, date));
    const fromSnap = typeof snap === "string" && snap !== "" ? parseFloat(snap) : NaN;
    if (!bills.has(id) && !Number.isFinite(fromSnap)) continue; // promemoria o scadenza eliminata senza importo
    const amount = Number.isFinite(fromSnap) ? fromSnap : (bills.get(id)?.amount ?? 0);
    const month = date.slice(0, 7);
    byMonth[month] = (byMonth[month] ?? 0) + amount;
  }
  const years = [...new Set(Object.keys(byMonth).map((m) => Number(m.slice(0, 4))))].sort((a, b) => a - b);
  return { byMonth, years };
}
