"use client";

import { notifyEvent } from "@/lib/push";
import type { PersonId } from "@/lib/types";
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from "lucide-react";
import { Segmented } from "@/components/ui";
import { WHO_LABEL, type Who } from "@/lib/cleaning";
import {
  dayLabel,
  isoOf,
  listEvents,
  serializeEvent,
  type CalEvent,
} from "@/lib/calendar";
import { toIsoDate } from "@/lib/bills";
import { keys } from "@/lib/entries";
import type { Household } from "@/lib/useHousehold";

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
const WEEKDAYS = ["L", "M", "M", "G", "V", "S", "D"];

const CHIP: Record<Who, string> = {
  antonio: "bg-antonio-soft text-antonio",
  gilda: "bg-gilda-soft text-gilda",
  both: "bg-line text-ink",
};
const DOT: Record<Who, string> = {
  antonio: "bg-antonio",
  gilda: "bg-gilda",
  both: "bg-ink",
};

function EventRow({
  e,
  onEdit,
  first,
}: {
  e: CalEvent;
  onEdit: (e: CalEvent) => void;
  first: boolean;
}) {
  return (
    <li
      className={`flex min-h-14 items-center gap-3 pr-2 pl-3.5 ${first ? "" : "border-t border-line"}`}
    >
      <span className="w-14 shrink-0 text-xs font-semibold text-muted">
        {e.time || "Giornata"}
      </span>
      <span className="min-w-0 flex-1 truncate font-semibold">{e.title}</span>
      <span
        className={`rounded-full px-2 py-0.5 text-[0.7rem] font-bold ${CHIP[e.who]}`}
      >
        {WHO_LABEL[e.who]}
      </span>
      <button
        type="button"
        onClick={() => onEdit(e)}
        aria-label={`Modifica ${e.title}`}
        className="grid size-10 shrink-0 place-items-center rounded-full text-muted"
      >
        <Pencil size={18} aria-hidden />
      </button>
    </li>
  );
}

export function CalendarView({
  hs,
  me,
}: {
  hs: Household;
  me: PersonId | null;
}) {
  const today = toIsoDate(new Date());
  const events = useMemo(() => listEvents(hs.entries), [hs.entries]);

  const [mode, setMode] = useState<"list" | "month">("list");
  const [cursor, setCursor] = useState(() => {
    const n = new Date();
    return { y: n.getFullYear(), m: n.getMonth() };
  });
  const [selected, setSelected] = useState(today);

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<CalEvent | null>(null);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(today);
  const [time, setTime] = useState("");
  const [who, setWho] = useState<Who>("both");

  function openNew(forDate: string) {
    setEditing(null);
    setTitle("");
    setDate(forDate);
    setTime("");
    setWho("both");
    setShowForm(true);
  }

  function startEdit(e: CalEvent) {
    setEditing(e);
    setTitle(e.title);
    setDate(e.date);
    setTime(e.time);
    setWho(e.who);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function closeForm() {
    setShowForm(false);
    setEditing(null);
  }

  function save() {
    const t = title.trim();
    if (!t || !date) return;
    const id =
      editing?.id ??
      `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    hs.setEntry(keys.event(id), serializeEvent({ title: t, date, time, who }));
    if (!editing) notifyEvent(me, "event_added", t);
    setSelected(date);
    closeForm();
  }

  function remove() {
    if (!editing) return;
    if (!window.confirm(`Eliminare "${editing.title}"?`)) return;
    hs.setEntry(keys.event(editing.id), null);
    closeForm();
  }

  // --- elenco: da oggi in poi, raggruppato per giorno ---
  const upcoming = events.filter((e) => e.date >= today);
  const groups: { date: string; items: CalEvent[] }[] = [];
  for (const e of upcoming) {
    const last = groups[groups.length - 1];
    if (last && last.date === e.date) last.items.push(e);
    else groups.push({ date: e.date, items: [e] });
  }

  // --- mese ---
  const daysInMonth = new Date(cursor.y, cursor.m + 1, 0).getDate();
  const offset = (new Date(cursor.y, cursor.m, 1).getDay() + 6) % 7;
  const cells: (number | null)[] = [
    ...Array(offset).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  const byDate = new Map<string, CalEvent[]>();
  for (const e of events)
    byDate.set(e.date, [...(byDate.get(e.date) ?? []), e]);
  const selectedEvents = byDate.get(selected) ?? [];

  function shiftMonth(delta: number) {
    setCursor((c) => {
      const d = new Date(c.y, c.m + delta, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });
  }

  return (
    <section aria-label="Calendario">
      <div className="mb-3">
        <Segmented
          label="Vista"
          value={mode}
          onChange={setMode}
          options={[
            { value: "list", label: "Elenco" },
            { value: "month", label: "Mese" },
          ]}
        />
      </div>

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
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Impegno (es. Dentista, Cena da Marco)"
            autoFocus
            className="min-h-11 rounded-full border border-line bg-white px-4 text-[0.95rem]"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              aria-label="Data"
              className="min-h-11 rounded-full border border-line bg-white px-3 text-[0.95rem]"
            />
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              aria-label="Ora (facoltativa)"
              className="min-h-11 rounded-full border border-line bg-white px-3 text-[0.95rem]"
            />
          </div>
          <select
            value={who}
            onChange={(e) => setWho(e.target.value as Who)}
            aria-label="Per chi"
            className="min-h-11 rounded-full border border-line bg-white px-4 text-[0.95rem]"
          >
            <option value="both">Insieme</option>
            <option value="antonio">Antonio</option>
            <option value="gilda">Gilda</option>
          </select>
          {editing ? (
            <button
              type="button"
              onClick={remove}
              className="flex min-h-11 items-center justify-center gap-2 rounded-full border border-bad/40 text-sm font-semibold text-bad"
            >
              <Trash2 size={16} aria-hidden />
              Elimina impegno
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
              disabled={!title.trim() || !date}
              className="min-h-11 flex-1 rounded-full bg-ink text-sm font-semibold text-white disabled:opacity-40"
            >
              {editing ? "Salva modifiche" : "Salva"}
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => openNew(mode === "month" ? selected : today)}
          className="mb-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-ink px-4 text-sm font-semibold text-white"
        >
          <Plus size={18} aria-hidden />
          Aggiungi impegno
        </button>
      )}

      {mode === "list" ? (
        groups.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted">
            Nessun impegno in programma.
          </p>
        ) : (
          groups.map((g) => (
            <div key={g.date} className="mb-3">
              <h2
                className={`mb-1.5 px-1 text-sm font-bold ${g.date === today ? "text-ink" : "text-muted"}`}
              >
                {dayLabel(g.date, today)}
              </h2>
              <ul className="overflow-hidden rounded-[22px] border border-line bg-surface">
                {g.items.map((e, i) => (
                  <EventRow
                    key={e.id}
                    e={e}
                    onEdit={startEdit}
                    first={i === 0}
                  />
                ))}
              </ul>
            </div>
          ))
        )
      ) : (
        <>
          <div className="mb-2 flex items-center justify-between">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Mese precedente"
              className="grid size-10 place-items-center rounded-full"
            >
              <ChevronLeft size={20} aria-hidden />
            </button>
            <h2 className="text-base font-bold">
              {MONTHS[cursor.m]} {cursor.y}
            </h2>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Mese successivo"
              className="grid size-10 place-items-center rounded-full"
            >
              <ChevronRight size={20} aria-hidden />
            </button>
          </div>
          <div className="rounded-[22px] border border-line bg-surface p-2">
            <div className="grid grid-cols-7 text-center text-[0.7rem] font-semibold text-muted">
              {WEEKDAYS.map((d, i) => (
                <span key={i} className="py-1">
                  {d}
                </span>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {cells.map((d, i) => {
                if (d === null) return <span key={`e${i}`} />;
                const iso = isoOf(cursor.y, cursor.m, d);
                const evs = byDate.get(iso) ?? [];
                const isToday = iso === today;
                const isSel = iso === selected;
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => setSelected(iso)}
                    aria-label={`${d} ${MONTHS[cursor.m]}${evs.length ? `, ${evs.length} impegni` : ""}`}
                    aria-pressed={isSel}
                    className={`m-0.5 flex min-h-12 flex-col items-center justify-start rounded-2xl pt-1.5 text-sm font-semibold ${
                      isSel ? "bg-ink text-white" : isToday ? "bg-line" : ""
                    }`}
                  >
                    {d}
                    <span className="mt-1 flex h-1.5 gap-0.5">
                      {evs.slice(0, 3).map((e) => (
                        <span
                          key={e.id}
                          className={`size-1.5 rounded-full ${isSel ? "bg-white" : DOT[e.who]}`}
                        />
                      ))}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          <h2 className="mt-4 mb-1.5 px-1 text-sm font-bold">
            {dayLabel(selected, today)}
          </h2>
          {selectedEvents.length === 0 ? (
            <p className="px-1 text-sm text-muted">
              Nessun impegno questo giorno.
            </p>
          ) : (
            <ul className="overflow-hidden rounded-[22px] border border-line bg-surface">
              {selectedEvents.map((e, i) => (
                <EventRow key={e.id} e={e} onEdit={startEdit} first={i === 0} />
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
