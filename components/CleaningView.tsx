"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, ChevronDown, Pencil, Plus, Trash2, X } from "lucide-react";
import { getValue, keys } from "@/lib/entries";
import { notifyCleaningDone, notifyRoomDone } from "@/lib/push";
import {
  NO_ROOM,
  WHO_LABEL,
  doneBy,
  doneCounts,
  isDone,
  isDueIn,
  isoWeekId,
  listTasks,
  missedLastWeek,
  prevWeekId,
  roomCompletedBy,
  allRooms,
  listCustomRooms,
  roomSlug,
  roomsOf,
  seedTaskEntries,
  serializeTask,
  type Task,
  type Who,
  weekIndex,
} from "@/lib/cleaning";
import type { PersonId } from "@/lib/types";
import type { Household } from "@/lib/useHousehold";

const NEW_ROOM = "__new__";

const WHO_STYLE: Record<Who, string> = {
  antonio: "bg-antonio-soft text-antonio",
  gilda: "bg-gilda-soft text-gilda",
  both: "bg-line text-ink",
};

function WhoChip({ who }: { who: Who }) {
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[0.7rem] font-bold ${WHO_STYLE[who]}`}
    >
      {WHO_LABEL[who]}
    </span>
  );
}

export function CleaningView({
  hs,
  me,
}: {
  hs: Household;
  me: PersonId | null;
}) {
  const now = new Date();
  const week = isoWeekId(now);
  const prev = prevWeekId(now);

  const allTasks = useMemo(() => listTasks(hs.entries), [hs.entries]);
  const tasks = useMemo(
    () => allTasks.filter((t) => isDueIn(t, new Date())),
    [allTasks],
  );
  const notThisWeek = useMemo(
    () => allTasks.filter((t) => !isDueIn(t, new Date())),
    [allTasks],
  );
  const missed = useMemo(
    () => missedLastWeek(hs.entries, allTasks, new Date()),
    [hs.entries, allTasks],
  );

  // Prima volta: carico i compiti consigliati (una sola volta, dopo la prima sincronizzazione)
  const seeded = getValue(hs.entries, keys.seedCleaning) === true;
  const canSeed = hs.ready && (hs.status === "synced" || !hs.hasCloud);
  useEffect(() => {
    if (seeded || !canSeed) return;
    const t = new Date();
    hs.setEntries([
      ...seedTaskEntries(isoWeekId(t), weekIndex(t)),
      [keys.seedCleaning, true],
    ]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seeded, canSeed]);

  const customRoomNames = useMemo(
    () => listCustomRooms(hs.entries).map((r) => r.name),
    [hs.entries],
  );
  const rooms = useMemo(() => allRooms(hs.entries), [hs.entries]);

  const [name, setName] = useState("");
  const [who, setWho] = useState<Who>("both");
  const [room, setRoom] = useState("");
  const [newRoom, setNewRoom] = useState("");
  const [allRoomsToo, setAllRoomsToo] = useState(false);
  const [closedRooms, setClosedRooms] = useState<Record<string, boolean>>({});
  const [every, setEvery] = useState<1 | 2>(1);
  const [startNext, setStartNext] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);

  const thisCounts = doneCounts(hs.entries, allTasks, week);
  const prevCounts = doneCounts(hs.entries, allTasks, prev);
  const hasCounts =
    thisCounts.antonio +
      thisCounts.gilda +
      prevCounts.antonio +
      prevCounts.gilda >
    0;

  const doneCount = tasks.filter((t) => isDone(hs.entries, t.id, week)).length;
  const pct = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0;

  function closeForm() {
    setShowAdd(false);
    setEditing(null);
    setName("");
    setWho("both");
    setRoom("");
    setNewRoom("");
    setAllRoomsToo(false);
    setEvery(1);
    setStartNext(false);
  }

  function addTask() {
    const trimmed = name.trim();
    if (!trimmed) return;

    // Stanza scelta (o nuova): se nuova la salvo tra le stanze, riusando una con lo stesso nome se c'è già
    const updates: [string, string][] = [];
    let chosen = room;
    if (room === NEW_ROOM) {
      const typed = newRoom.trim();
      const existing = rooms.find(
        (r) => r.toLowerCase() === typed.toLowerCase(),
      );
      chosen = existing ?? typed;
      if (chosen && !existing)
        updates.push([keys.room(roomSlug(chosen)), chosen]);
    }

    if (editing) {
      hs.setEntries([
        ...updates,
        [
          keys.task(editing.id),
          serializeTask({ ...editing, name: trimmed, who, room: chosen }),
        ],
      ]);
      closeForm();
      return;
    }

    const stamp = Date.now().toString(36);
    const targets = allRoomsToo ? rooms : [chosen];
    targets.forEach((r, i) => {
      updates.push([
        keys.task(`${stamp}${i}${Math.random().toString(36).slice(2, 5)}`),
        serializeTask({
          name: trimmed,
          who,
          room: r,
          since: week,
          every,
          anchor: weekIndex(new Date()) + (every === 2 && startNext ? 1 : 0),
        }),
      ]);
    });
    hs.setEntries(updates);
    closeForm();
  }

  /** Toglie una stanza nostra (solo se non ha compiti). */
  function removeRoom(name: string) {
    const slug = listCustomRooms(hs.entries).find((r) => r.name === name)?.slug;
    if (!slug) return;
    if (!window.confirm(`Rimuovere la stanza "${name}"?`)) return;
    hs.setEntry(keys.room(slug), null);
    setRoom("");
  }

  function startEdit(t: Task) {
    setEditing(t);
    setName(t.name);
    setWho(t.who);
    setRoom(t.room);
    setShowAdd(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function removeEditing() {
    if (!editing) return;
    if (!window.confirm(`Eliminare "${editing.name}"?`)) return;
    hs.setEntry(keys.task(editing.id), null);
    closeForm();
  }

  /** Tocca la pillola: Insieme → Antonio → Gilda → Insieme. */
  function changeWho(t: Task) {
    const next: Who =
      t.who === "both" ? "antonio" : t.who === "antonio" ? "gilda" : "both";
    hs.setEntry(keys.task(t.id), serializeTask({ ...t, who: next }));
  }

  /** Tocca la frequenza: ogni settimana ⇄ ogni 2 settimane (parte da questa settimana). */
  function changeEvery(t: Task) {
    const next: 1 | 2 = t.every === 1 ? 2 : 1;
    hs.setEntry(
      keys.task(t.id),
      serializeTask({ ...t, every: next, anchor: weekIndex(new Date()) }),
    );
  }

  return (
    <section aria-label="Pulizie">
      {missed.length > 0 ? (
        <div className="mb-3 rounded-[22px] border border-warn/40 bg-surface p-4">
          <h2 className="text-sm font-bold">Non fatte la settimana scorsa</h2>
          <p className="mt-0.5 text-xs text-muted">
            Toccale per segnarle come fatte ora, oppure lasciale perdere con la
            X.
          </p>
          <ul className="mt-2">
            {missed.map((t, idx) => (
              <li
                key={t.id}
                className={`flex min-h-12 items-center gap-2 ${idx > 0 ? "border-t border-line" : ""}`}
              >
                <button
                  type="button"
                  onClick={() => {
                    hs.setEntry(keys.done(t.id, prev), me ?? true);
                    if (me && !t.room) notifyCleaningDone(me, t.name, true);
                  }}
                  className="flex min-h-12 flex-1 items-center gap-2.5 text-left"
                >
                  <span className="size-5 shrink-0 rounded-full border-2 border-warn" />
                  <span className="min-w-0 flex-1 truncate font-semibold">
                    {t.name}
                  </span>
                  <WhoChip who={t.who} />
                </button>
                <button
                  type="button"
                  onClick={() => hs.setEntry(keys.done(t.id, prev), "skip")}
                  aria-label={`Lascia perdere ${t.name}`}
                  className="grid size-9 shrink-0 place-items-center rounded-full text-muted"
                >
                  <X size={18} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mb-3 rounded-[22px] border border-line bg-surface p-4">
        <p className="text-xs font-semibold tracking-wide text-muted uppercase">
          Questa settimana
        </p>
        <p className="mt-1 text-3xl font-extrabold tracking-tight">
          {doneCount}{" "}
          <span className="text-lg font-bold text-muted">
            su {tasks.length} fatte
          </span>
        </p>
        <div
          className="mt-2 h-2 overflow-hidden rounded-full bg-line"
          aria-hidden
        >
          <div
            className="h-full rounded-full bg-ok transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-muted">
          Ogni lunedì si riparte da capo. Tocca il nome Antonio/Gilda/Insieme
          per cambiare chi lo fa.
        </p>
      </div>

      {hasCounts ? (
        <div className="mb-3 rounded-[22px] border border-line bg-surface p-4">
          <h2 className="text-sm font-bold">Chi ha fatto cosa</h2>
          <div className="mt-2 grid grid-cols-[1fr_auto_auto] items-center gap-x-5 gap-y-1.5 text-sm">
            <span />
            <span className="text-right text-xs font-semibold text-muted">
              Questa sett.
            </span>
            <span className="text-right text-xs font-semibold text-muted">
              Scorsa
            </span>
            {(["antonio", "gilda"] as const).map((p) => (
              <div key={p} className="contents">
                <span
                  className={`font-bold ${p === "antonio" ? "text-antonio" : "text-gilda"}`}
                >
                  {WHO_LABEL[p]}
                </span>
                <span className="text-right text-lg font-extrabold tabular-nums">
                  {thisCounts[p]}
                </span>
                <span className="text-right text-lg font-bold text-muted tabular-nums">
                  {prevCounts[p]}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {showAdd ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addTask();
          }}
          className="mb-3 grid gap-2 rounded-[22px] border border-line bg-surface p-3"
        >
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Compito (es. Lavare i pavimenti)"
            autoFocus
            className="min-h-11 rounded-full border border-line bg-white px-4 text-[0.95rem]"
          />
          <select
            value={room}
            disabled={allRoomsToo}
            onChange={(e) => setRoom(e.target.value)}
            aria-label="Stanza"
            className="min-h-11 rounded-full border border-line bg-white px-4 text-[0.95rem]"
          >
            <option value="">Stanza: nessuna</option>
            {rooms.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
            <option value={NEW_ROOM}>＋ Nuova stanza…</option>
          </select>
          {room === NEW_ROOM ? (
            <input
              type="text"
              value={newRoom}
              onChange={(e) => setNewRoom(e.target.value)}
              placeholder="Nome della nuova stanza"
              aria-label="Nome della nuova stanza"
              className="min-h-11 rounded-full border border-line bg-white px-4 text-[0.95rem]"
            />
          ) : null}
          {customRoomNames.includes(room) &&
          !allTasks.some((t) => t.room === room) ? (
            <button
              type="button"
              onClick={() => removeRoom(room)}
              className="text-left text-xs font-semibold text-bad"
            >
              Rimuovi la stanza &quot;{room}&quot; (è vuota)
            </button>
          ) : null}
          {!editing ? (
            <label className="flex min-h-11 items-center gap-2.5 px-2 text-sm font-semibold">
              <input
                type="checkbox"
                checked={allRoomsToo}
                onChange={(e) => setAllRoomsToo(e.target.checked)}
                className="size-5 accent-[#4a332a]"
              />
              Aggiungi a tutte le stanze ({rooms.length})
            </label>
          ) : null}
          <select
            value={who}
            onChange={(e) => setWho(e.target.value as Who)}
            aria-label="Chi lo fa"
            className="min-h-11 rounded-full border border-line bg-white px-4 text-[0.95rem]"
          >
            <option value="both">Insieme</option>
            <option value="antonio">Antonio</option>
            <option value="gilda">Gilda</option>
          </select>
          {!editing ? (
            <select
              value={every}
              onChange={(e) => setEvery(Number(e.target.value) as 1 | 2)}
              aria-label="Frequenza"
              className="min-h-11 rounded-full border border-line bg-white px-4 text-[0.95rem]"
            >
              <option value={1}>Ogni settimana</option>
              <option value={2}>Ogni 2 settimane</option>
            </select>
          ) : null}
          {!editing && every === 2 ? (
            <select
              value={startNext ? "next" : "now"}
              onChange={(e) => setStartNext(e.target.value === "next")}
              aria-label="Prima volta"
              className="min-h-11 rounded-full border border-line bg-white px-4 text-[0.95rem]"
            >
              <option value="now">Prima volta: questa settimana</option>
              <option value="next">Prima volta: settimana prossima</option>
            </select>
          ) : null}
          {editing ? (
            <button
              type="button"
              onClick={removeEditing}
              className="flex min-h-11 items-center justify-center gap-2 rounded-full border border-bad/40 text-sm font-semibold text-bad"
            >
              <Trash2 size={16} aria-hidden />
              Elimina compito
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
              disabled={!name.trim() || (room === NEW_ROOM && !allRoomsToo && !newRoom.trim())}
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
          Aggiungi compito
        </button>
      )}

      {allTasks.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted">
          Nessun compito. Aggiungi il primo, ad esempio il bagno.
        </p>
      ) : tasks.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted">
          Niente in programma questa settimana.
        </p>
      ) : (
        <div className="space-y-3">
          {roomsOf(tasks, rooms).map((r) => {
            const inRoom = tasks.filter((t) => (t.room || NO_ROOM) === r);
            const doneIn = inRoom.filter((t) =>
              isDone(hs.entries, t.id, week),
            ).length;
            const open = !closedRooms[r];
            return (
              <div key={r}>
                <button
                  type="button"
                  onClick={() => setClosedRooms((c) => ({ ...c, [r]: !c[r] }))}
                  aria-expanded={open}
                  className="mb-1.5 flex min-h-10 w-full items-center gap-2 px-1 text-left"
                >
                  <ChevronDown
                    size={18}
                    aria-hidden
                    className={`shrink-0 text-muted transition-transform ${open ? "" : "-rotate-90"}`}
                  />
                  <h2 className="flex-1 text-sm font-bold">{r}</h2>
                  <span
                    className={`text-xs font-semibold ${doneIn === inRoom.length ? "text-ok" : "text-muted"}`}
                  >
                    {doneIn}/{inRoom.length} fatte
                  </span>
                </button>
                {open ? (
                  <ul className="overflow-hidden rounded-[22px] border border-line bg-surface">
                    {inRoom.map((t, idx) => {
                      const done = isDone(hs.entries, t.id, week);
                      return (
                        <li
                          key={t.id}
                          className={idx > 0 ? "border-t border-line" : ""}
                        >
                          <div className="flex min-h-14 items-center gap-2 pr-2 pl-3.5">
                            <button
                              type="button"
                              role="checkbox"
                              aria-checked={done}
                              onClick={() => {
                                hs.setEntry(
                                  keys.done(t.id, week),
                                  done ? false : (me ?? true),
                                );
                                if (!done && me) {
                                  if (!t.room) notifyCleaningDone(me, t.name);
                                  else {
                                    const counts = roomCompletedBy(
                                      hs.entries,
                                      tasks,
                                      t.room,
                                      week,
                                      t.id,
                                      me,
                                    );
                                    if (counts)
                                      notifyRoomDone(me, t.room, counts);
                                  }
                                }
                              }}
                              className="flex min-h-14 min-w-0 flex-1 items-center gap-3 text-left"
                            >
                              <span
                                className={`grid size-6 shrink-0 place-items-center rounded-full border-2 ${
                                  done
                                    ? "border-ok bg-ok text-white"
                                    : "border-line"
                                }`}
                              >
                                {done ? (
                                  <Check
                                    size={14}
                                    strokeWidth={3}
                                    aria-hidden
                                  />
                                ) : null}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span
                                  className={`block truncate font-semibold ${done ? "text-muted line-through" : ""}`}
                                >
                                  {t.name}
                                </span>
                                {done && doneBy(hs.entries, t.id, week) ? (
                                  <span className="block text-xs text-muted">
                                    Fatto da{" "}
                                    {WHO_LABEL[doneBy(hs.entries, t.id, week)!]}
                                  </span>
                                ) : null}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => changeEvery(t)}
                              aria-label={`Cambia frequenza di ${t.name} (ora ${t.every === 2 ? "ogni 2 settimane" : "ogni settimana"})`}
                              className="shrink-0 rounded-full px-1 py-2 text-[0.65rem] font-semibold text-muted"
                            >
                              {t.every === 2 ? "Ogni 2 sett." : "Ogni sett."}
                            </button>
                            <button
                              type="button"
                              onClick={() => changeWho(t)}
                              aria-label={`Cambia assegnatario di ${t.name} (ora ${WHO_LABEL[t.who]})`}
                              className="grid min-h-10 shrink-0 place-items-center"
                            >
                              <WhoChip who={t.who} />
                            </button>
                            <button
                              type="button"
                              onClick={() => startEdit(t)}
                              aria-label={`Modifica ${t.name}`}
                              className="grid size-10 shrink-0 place-items-center rounded-full text-muted"
                            >
                              <Pencil size={18} aria-hidden />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
      {notThisWeek.length > 0 ? (
        <>
          <h2 className="mt-4 mb-1.5 px-1 text-sm font-bold">
            Non in programma questa settimana
          </h2>
          <ul className="overflow-hidden rounded-[22px] border border-line bg-surface">
            {notThisWeek.map((t, idx) => (
              <li key={t.id} className={idx > 0 ? "border-t border-line" : ""}>
                <div className="flex min-h-14 items-center gap-2 pr-2 pl-3.5">
                  <span className="min-w-0 flex-1 truncate font-semibold text-muted">
                    {t.name}
                    {t.room ? (
                      <span className="block text-xs font-normal">
                        {t.room}
                      </span>
                    ) : null}
                  </span>
                  <button
                    type="button"
                    onClick={() => changeEvery(t)}
                    aria-label={`Cambia frequenza di ${t.name} (ora ogni 2 settimane)`}
                    className="shrink-0 rounded-full px-1 py-2 text-[0.65rem] font-semibold text-muted"
                  >
                    Ogni 2 sett.
                  </button>
                  <button
                    type="button"
                    onClick={() => changeWho(t)}
                    aria-label={`Cambia assegnatario di ${t.name} (ora ${WHO_LABEL[t.who]})`}
                    className="grid min-h-10 shrink-0 place-items-center"
                  >
                    <WhoChip who={t.who} />
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(t)}
                    aria-label={`Modifica ${t.name}`}
                    className="grid size-10 shrink-0 place-items-center rounded-full text-muted"
                  >
                    <Pencil size={18} aria-hidden />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}
