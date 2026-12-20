"use client";

import { notifyEvent } from "@/lib/push";
import type { PersonId } from "@/lib/types";
import { useMemo, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { NotificationCard } from "@/components/NotificationCard";
import { keys } from "@/lib/entries";
import {
  REPEATS,
  daysUntil,
  listBillItems,
  paidTotals,
  serializeBill,
  toIsoDate,
  type BillItem,
  type Repeat,
} from "@/lib/bills";
import type { Household } from "@/lib/useHousehold";

const euro = (n: number) =>
  n.toLocaleString("it-IT", { style: "currency", currency: "EUR" });

function formatDate(s: string): string {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("it-IT", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function whenLabel(
  item: BillItem,
  today: string,
): { text: string; tone: "bad" | "warn" | "muted" | "ok" } {
  if (item.paid) return { text: "Pagata", tone: "ok" };
  const n = daysUntil(item.due, today);
  if (n < 0)
    return {
      text: n === -1 ? "Scaduta ieri" : `Scaduta da ${-n} giorni`,
      tone: "bad",
    };
  if (n === 0) return { text: "Scade oggi", tone: "bad" };
  if (n === 1) return { text: "Scade domani", tone: "warn" };
  if (n <= 7) return { text: `Scade tra ${n} giorni`, tone: "warn" };
  return { text: `Scade il ${formatDate(item.due)}`, tone: "muted" };
}

const TONE: Record<string, string> = {
  bad: "text-bad",
  warn: "text-warn",
  muted: "text-muted",
  ok: "text-ok",
};

export function BillsView({ hs, me }: { hs: Household; me: PersonId | null }) {
  const today = toIsoDate(new Date());
  const items = useMemo(
    () => listBillItems(hs.entries, today),
    [hs.entries, today],
  );

  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(today);
  const [repeat, setRepeat] = useState<Repeat>("monthly");
  const [showAdd, setShowAdd] = useState(false);
  const [showTotals, setShowTotals] = useState(false);
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [editing, setEditing] = useState<{
    id: string;
    due: string;
    origDate: string;
  } | null>(null);

  const totals = useMemo(() => paidTotals(hs.entries), [hs.entries]);
  const yearTotal = Object.entries(totals.byMonth)
    .filter(([m]) => m.startsWith(String(year)))
    .reduce((sum, [, v]) => sum + v, 0);
  const MONTHS = [
    "Gennaio",
    "Febbraio",
    "Marzo",
    "Aprile",
    "Maggio",
    "Giugno",
    "Luglio",
    "Agosto",
    "Settembre",
    "Ottobre",
    "Novembre",
    "Dicembre",
  ];
  const minYear = Math.min(new Date().getFullYear(), ...totals.years);
  const maxYear = Math.max(new Date().getFullYear(), ...totals.years);

  const toPay = items
    .filter((i) => !i.paid)
    .sort((a, b) => a.due.localeCompare(b.due));
  const paid = items
    .filter((i) => i.paid)
    .sort((a, b) => a.due.localeCompare(b.due));

  const monthKey = today.slice(0, 7);
  const dueThisMonth = toPay.filter((i) => i.due.slice(0, 7) <= monthKey);
  const monthTotal = dueThisMonth.reduce(
    (sum, i) => sum + (i.bill.amount ?? 0),
    0,
  );

  function closeForm() {
    setShowAdd(false);
    setEditing(null);
    setName("");
    setAmount("");
    setDate(today);
    setRepeat("monthly");
  }

  function saveBill() {
    const trimmed = name.trim();
    if (!trimmed || !date) return;
    const parsed = parseFloat(amount.replace(",", "."));
    const id =
      editing?.id ??
      `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    // se non hai toccato la data, resta quella originale (evita di spostare il giorno dei mesi corti)
    const finalDate = editing && date === editing.due ? editing.origDate : date;
    hs.setEntry(
      keys.bill(id),
      serializeBill({
        name: trimmed,
        amount: Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined,
        date: finalDate,
        repeat,
      }),
    );
    if (!editing) notifyEvent(me, "bill_added", trimmed);
    closeForm();
  }

  function startEdit(item: BillItem) {
    setEditing({ id: item.bill.id, due: item.due, origDate: item.bill.date });
    setName(item.bill.name);
    setAmount(
      item.bill.amount != null
        ? String(item.bill.amount).replace(".", ",")
        : "",
    );
    setDate(item.due);
    setRepeat(item.bill.repeat);
    setShowAdd(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function togglePaid(item: BillItem) {
    const pk = keys.paid(item.bill.id, item.due);
    const ak = keys.paidAmount(item.bill.id, item.due);
    if (item.paid) {
      hs.setEntries([
        [pk, false],
        [ak, null],
      ]);
    } else {
      hs.setEntries([
        [pk, true],
        [ak, item.bill.amount != null ? String(item.bill.amount) : null],
      ]);
      notifyEvent(me, "bill_paid", item.bill.name);
    }
  }

  function removeEditing() {
    if (!editing) return;
    if (!window.confirm(`Eliminare "${name.trim() || "questa scadenza"}"?`))
      return;
    hs.setEntry(keys.bill(editing.id), null);
    closeForm();
  }

  const renderRow = (item: BillItem, idx: number) => {
    const when = whenLabel(item, today);
    const repeatLabel = REPEATS.find((r) => r.id === item.bill.repeat)!.label;
    return (
      <li key={item.bill.id} className={idx > 0 ? "border-t border-line" : ""}>
        <div className="flex min-h-16 items-center gap-2 pr-2 pl-3.5">
          <button
            type="button"
            role="checkbox"
            aria-checked={item.paid}
            aria-label={`Segna "${item.bill.name}" come ${item.paid ? "da pagare" : "pagata"}`}
            onClick={() => togglePaid(item)}
            className="flex min-h-16 flex-1 items-center gap-3 text-left"
          >
            <span
              className={`grid size-6 shrink-0 place-items-center rounded-full border-2 ${
                item.paid ? "border-ok bg-ok text-white" : "border-line"
              }`}
            >
              {item.paid ? (
                <Check size={14} strokeWidth={3} aria-hidden />
              ) : null}
            </span>
            <span className="min-w-0 flex-1">
              <span
                className={`block truncate font-semibold ${item.paid ? "text-muted line-through" : ""}`}
              >
                {item.bill.name}
              </span>
              <span className={`block text-xs font-medium ${TONE[when.tone]}`}>
                {when.text}
                {item.bill.repeat !== "once" ? (
                  <span className="text-muted">
                    {" "}
                    · {repeatLabel.toLowerCase()}
                  </span>
                ) : null}
              </span>
            </span>
            {item.bill.amount != null ? (
              <span className="shrink-0 font-bold tabular-nums">
                {euro(item.bill.amount)}
              </span>
            ) : null}
          </button>
          <button
            type="button"
            onClick={() => startEdit(item)}
            aria-label={`Modifica ${item.bill.name}`}
            className="grid size-10 shrink-0 place-items-center rounded-full text-muted"
          >
            <Pencil size={18} aria-hidden />
          </button>
        </div>
      </li>
    );
  };

  return (
    <section aria-label="Bollette e scadenze">
      <div className="mb-3 rounded-[22px] border border-line bg-surface p-4">
        <p className="text-xs font-semibold tracking-wide text-muted uppercase">
          Da pagare questo mese
        </p>
        <p className="mt-1 text-3xl font-extrabold tracking-tight">
          {euro(monthTotal)}
        </p>
        <p className="mt-1 text-sm text-muted">
          {dueThisMonth.length === 0
            ? "Nessuna scadenza in sospeso"
            : dueThisMonth.length === 1
              ? "1 scadenza in sospeso"
              : `${dueThisMonth.length} scadenze in sospeso`}
        </p>
      </div>

      {showAdd ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveBill();
          }}
          className="mb-3 grid gap-2 rounded-[22px] border border-line bg-surface p-3"
        >
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nome (es. Affitto, Luce)"
            autoFocus
            className="min-h-11 rounded-full border border-line bg-white px-4 text-[0.95rem]"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Importo €"
              className="min-h-11 rounded-full border border-line bg-white px-4 text-[0.95rem]"
            />
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              aria-label="Data di scadenza"
              className="min-h-11 rounded-full border border-line bg-white px-3 text-[0.95rem]"
            />
          </div>
          <select
            value={repeat}
            onChange={(e) => setRepeat(e.target.value as Repeat)}
            aria-label="Ripetizione"
            className="min-h-11 rounded-full border border-line bg-white px-4 text-[0.95rem]"
          >
            {REPEATS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
          {editing ? (
            <button
              type="button"
              onClick={removeEditing}
              className="flex min-h-11 items-center justify-center gap-2 rounded-full border border-bad/40 text-sm font-semibold text-bad"
            >
              <Trash2 size={16} aria-hidden />
              Elimina scadenza
            </button>
          ) : null}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={closeForm}
              className="min-h-11 flex-1 rounded-full border border-line text-sm font-semibold"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={!name.trim() || !date}
              className="min-h-11 flex-1 rounded-full bg-ink text-sm font-semibold text-white disabled:opacity-40"
            >
              {editing ? "Salva modifiche" : "Salva"}
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="mb-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-ink px-4 text-sm font-semibold text-white"
        >
          <Plus size={18} aria-hidden />
          Aggiungi scadenza
        </button>
      )}

      {items.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted">
          Nessuna scadenza. Aggiungi l&apos;affitto o la prima bolletta.
        </p>
      ) : null}

      {toPay.length > 0 ? (
        <>
          <h2 className="mb-1.5 px-1 text-sm font-bold">Da pagare</h2>
          <ul className="mb-4 overflow-hidden rounded-[22px] border border-line bg-surface">
            {toPay.map(renderRow)}
          </ul>
        </>
      ) : null}

      {paid.length > 0 ? (
        <>
          <h2 className="mb-1.5 px-1 text-sm font-bold">Pagate</h2>
          <ul className="overflow-hidden rounded-[22px] border border-line bg-surface">
            {paid.map(renderRow)}
          </ul>
        </>
      ) : null}

      {items.length > 0 || totals.years.length > 0 ? (
        <div className="mt-4 rounded-[22px] border border-line bg-surface p-4">
          <button
            type="button"
            onClick={() => setShowTotals((v) => !v)}
            aria-expanded={showTotals}
            className="flex w-full items-center justify-between text-left"
          >
            <span className="text-sm font-bold">Totali pagati</span>
            <span className="text-sm text-muted">
              {showTotals ? "Chiudi" : "Mostra"}
            </span>
          </button>
          {showTotals ? (
            <div className="mt-3">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setYear((y) => y - 1)}
                  disabled={year <= minYear}
                  aria-label="Anno precedente"
                  className="grid size-9 place-items-center rounded-full text-ink disabled:opacity-30"
                >
                  <ChevronLeft size={20} aria-hidden />
                </button>
                <div className="text-center">
                  <p className="text-xs font-semibold tracking-wide text-muted uppercase">
                    Totale {year}
                  </p>
                  <p className="text-2xl font-extrabold tracking-tight">
                    {euro(yearTotal)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setYear((y) => y + 1)}
                  disabled={year >= maxYear}
                  aria-label="Anno successivo"
                  className="grid size-9 place-items-center rounded-full text-ink disabled:opacity-30"
                >
                  <ChevronRight size={20} aria-hidden />
                </button>
              </div>
              <ul className="mt-3">
                {MONTHS.map((name, i) => {
                  const total =
                    totals.byMonth[
                      `${year}-${String(i + 1).padStart(2, "0")}`
                    ] ?? 0;
                  return (
                    <li
                      key={name}
                      className={`flex items-center justify-between py-2 text-sm ${i > 0 ? "border-t border-line" : ""}`}
                    >
                      <span
                        className={total > 0 ? "font-semibold" : "text-muted"}
                      >
                        {name}
                      </span>
                      <span
                        className={`tabular-nums ${total > 0 ? "font-bold" : "text-muted"}`}
                      >
                        {total > 0 ? euro(total) : "—"}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-2 text-xs text-muted">
                Conta le scadenze segnate come pagate, nel mese in cui
                scadevano.
              </p>
            </div>
          ) : null}
        </div>
      ) : null}

      <NotificationCard />
    </section>
  );
}
