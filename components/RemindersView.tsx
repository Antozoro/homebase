"use client";

import { notifyEvent } from "@/lib/push";
import type { PersonId } from "@/lib/types";
import { useMemo, useState } from "react";
import { Check, Pencil, Plus, Trash2 } from "lucide-react";
import { NotificationCard } from "@/components/NotificationCard";
import {
  REPEATS,
  daysUntil,
  listReminderItems,
  serializeBill,
  toIsoDate,
  type BillItem,
  type Repeat,
} from "@/lib/bills";
import { keys } from "@/lib/entries";
import type { Household } from "@/lib/useHousehold";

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
): { text: string; tone: string } {
  if (item.paid) return { text: "Fatto", tone: "text-ok" };
  const n = daysUntil(item.due, today);
  if (n < 0)
    return {
      text: n === -1 ? "Era ieri" : `In ritardo di ${-n} giorni`,
      tone: "text-bad",
    };
  if (n === 0) return { text: "Oggi", tone: "text-bad" };
  if (n === 1) return { text: "Domani", tone: "text-warn" };
  if (n <= 7) return { text: `Tra ${n} giorni`, tone: "text-warn" };
  return { text: `Il ${formatDate(item.due)}`, tone: "text-muted" };
}

export function RemindersView({
  hs,
  me,
}: {
  hs: Household;
  me: PersonId | null;
}) {
  const today = toIsoDate(new Date());
  const items = useMemo(
    () => listReminderItems(hs.entries, today),
    [hs.entries, today],
  );

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<{
    id: string;
    due: string;
    origDate: string;
  } | null>(null);
  const [name, setName] = useState("");
  const [date, setDate] = useState(today);
  const [repeat, setRepeat] = useState<Repeat>("yearly");

  const todo = items
    .filter((i) => !i.paid)
    .sort((a, b) => a.due.localeCompare(b.due));
  const done = items
    .filter((i) => i.paid)
    .sort((a, b) => a.due.localeCompare(b.due));

  function closeForm() {
    setShowForm(false);
    setEditing(null);
    setName("");
    setDate(today);
    setRepeat("yearly");
  }

  function save() {
    const trimmed = name.trim();
    if (!trimmed || !date) return;
    const id =
      editing?.id ??
      `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const finalDate = editing && date === editing.due ? editing.origDate : date;
    hs.setEntry(
      keys.reminder(id),
      serializeBill({ name: trimmed, date: finalDate, repeat }),
    );
    if (!editing) notifyEvent(me, "reminder_added", trimmed);
    closeForm();
  }

  function startEdit(item: BillItem) {
    setEditing({ id: item.bill.id, due: item.due, origDate: item.bill.date });
    setName(item.bill.name);
    setDate(item.due);
    setRepeat(item.bill.repeat);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function removeEditing() {
    if (!editing) return;
    if (!window.confirm(`Eliminare "${name.trim() || "questo promemoria"}"?`))
      return;
    hs.setEntry(keys.reminder(editing.id), null);
    closeForm();
  }

  const renderRow = (item: BillItem, idx: number) => {
    const when = whenLabel(item, today);
    const repeatLabel = REPEATS.find(
      (r) => r.id === item.bill.repeat,
    )!.label.toLowerCase();
    return (
      <li key={item.bill.id} className={idx > 0 ? "border-t border-line" : ""}>
        <div className="flex min-h-16 items-center gap-2 pr-2 pl-3.5">
          <button
            type="button"
            role="checkbox"
            aria-checked={item.paid}
            aria-label={`Segna "${item.bill.name}" come ${item.paid ? "da fare" : "fatto"}`}
            onClick={() => {
              hs.setEntry(keys.paid(item.bill.id, item.due), !item.paid);
              if (!item.paid) notifyEvent(me, "reminder_done", item.bill.name);
            }}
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
              <span className={`block text-xs font-medium ${when.tone}`}>
                {when.text}
                {item.bill.repeat !== "once" ? (
                  <span className="text-muted"> · {repeatLabel}</span>
                ) : null}
              </span>
            </span>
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
    <section aria-label="Promemoria casa">
      {showForm ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
          className="mb-3 grid gap-2 rounded-[22px] border border-line bg-surface p-3"
        >
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Promemoria (es. Revisione caldaia)"
            autoFocus
            className="min-h-11 rounded-full border border-line bg-white px-4 text-[0.95rem]"
          />
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            aria-label="Data"
            className="min-h-11 rounded-full border border-line bg-white px-3 text-[0.95rem]"
          />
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
              Elimina promemoria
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
          onClick={() => setShowForm(true)}
          className="mb-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-ink px-4 text-sm font-semibold text-white"
        >
          <Plus size={18} aria-hidden />
          Aggiungi promemoria
        </button>
      )}

      {items.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted">
          Nessun promemoria. Aggiungi la revisione della caldaia o la scadenza
          di un&apos;assicurazione.
        </p>
      ) : null}

      {todo.length > 0 ? (
        <>
          <h2 className="mb-1.5 px-1 text-sm font-bold">Da fare</h2>
          <ul className="mb-4 overflow-hidden rounded-[22px] border border-line bg-surface">
            {todo.map(renderRow)}
          </ul>
        </>
      ) : null}

      {done.length > 0 ? (
        <>
          <h2 className="mb-1.5 px-1 text-sm font-bold">Fatti</h2>
          <ul className="overflow-hidden rounded-[22px] border border-line bg-surface">
            {done.map(renderRow)}
          </ul>
        </>
      ) : null}

      <NotificationCard />
    </section>
  );
}
