"use client";

import { notifyEvent } from "@/lib/push";
import { useMemo, useState } from "react";
import { Check, ExternalLink, Pencil, Plus, Trash2 } from "lucide-react";
import { keys } from "@/lib/entries";
import { WHO_LABEL } from "@/lib/cleaning";
import type { PersonId } from "@/lib/types";
import {
  DEFAULT_ROOMS,
  NO_ROOM,
  furnBoughtBy,
  isFurnBought,
  listFurniture,
  parsePrice,
  roomOrder,
  serializeFurn,
  type FurnItem,
} from "@/lib/furniture";
import { safeUrl } from "@/lib/wishes";
import type { Household } from "@/lib/useHousehold";

const euro = (n: number) => n.toLocaleString("it-IT", { style: "currency", currency: "EUR", maximumFractionDigits: 2 });

export function FurnitureView({ hs, me }: { hs: Household; me: PersonId | null }) {
  const items = useMemo(() => listFurniture(hs.entries), [hs.entries]);

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<FurnItem | null>(null);
  const [title, setTitle] = useState("");
  const [room, setRoom] = useState("");
  const [price, setPrice] = useState("");
  const [link, setLink] = useState("");

  const roomName = (f: FurnItem) => f.room.trim() || NO_ROOM;
  const rooms = roomOrder(items.map(roomName));
  const knownRooms = [...new Set([...DEFAULT_ROOMS, ...items.map((f) => f.room.trim()).filter(Boolean)])];

  const sum = (list: FurnItem[]) => list.reduce((acc, f) => acc + (f.price ?? 0), 0);
  const pending = items.filter((f) => !isFurnBought(hs.entries, f.id));
  const done = items.filter((f) => isFurnBought(hs.entries, f.id));

  function closeForm() {
    setShowForm(false);
    setEditing(null);
    setTitle("");
    setRoom("");
    setPrice("");
    setLink("");
  }

  function save() {
    const t = title.trim();
    if (!t) return;
    const id = editing?.id ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    hs.setEntry(keys.furn(id), serializeFurn({ title: t, room: room.trim(), price: parsePrice(price), link: link.trim() }));
    if (!editing) notifyEvent(me, "furn_added", t);
    closeForm();
  }

  function startEdit(f: FurnItem) {
    setEditing(f);
    setTitle(f.title);
    setRoom(f.room);
    setPrice(f.price != null ? String(f.price).replace(".", ",") : "");
    setLink(f.link);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function removeEditing() {
    if (!editing) return;
    if (!window.confirm(`Eliminare "${editing.title}"?`)) return;
    hs.setEntries([
      [keys.furn(editing.id), null],
      [keys.furnBought(editing.id), null],
    ]);
    closeForm();
  }

  const renderRow = (f: FurnItem, idx: number) => {
    const isDone = isFurnBought(hs.entries, f.id);
    const by = furnBoughtBy(hs.entries, f.id);
    const url = safeUrl(f.link);
    return (
      <li key={f.id} className={idx > 0 ? "border-t border-line" : ""}>
        <div className="flex min-h-16 items-center gap-1 pr-2 pl-3.5">
          <button
            type="button"
            role="checkbox"
            aria-checked={isDone}
            aria-label={`Segna "${f.title}" come ${isDone ? "da comprare" : "comprato"}`}
            onClick={() => {
              hs.setEntry(keys.furnBought(f.id), isDone ? false : (me ?? true));
              if (!isDone) notifyEvent(me, "furn_bought", f.title);
            }}
            className="flex min-h-16 flex-1 items-center gap-3 text-left"
          >
            <span
              className={`grid size-6 shrink-0 place-items-center rounded-full border-2 ${
                isDone ? "border-ok bg-ok text-white" : "border-line"
              }`}
            >
              {isDone ? <Check size={14} strokeWidth={3} aria-hidden /> : null}
            </span>
            <span className="min-w-0 flex-1">
              <span className={`block truncate font-semibold ${isDone ? "text-muted line-through" : ""}`}>{f.title}</span>
              {isDone && by ? <span className="block truncate text-xs text-muted">Comprato da {WHO_LABEL[by]}</span> : null}
            </span>
            {f.price != null ? <span className="shrink-0 text-sm font-bold">{euro(f.price)}</span> : null}
          </button>
          {url ? (
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Apri il link di ${f.title}`}
              className="grid size-10 shrink-0 place-items-center rounded-full text-muted"
            >
              <ExternalLink size={18} aria-hidden />
            </a>
          ) : null}
          <button
            type="button"
            onClick={() => startEdit(f)}
            aria-label={`Modifica ${f.title}`}
            className="grid size-10 shrink-0 place-items-center rounded-full text-muted"
          >
            <Pencil size={18} aria-hidden />
          </button>
        </div>
      </li>
    );
  };

  return (
    <section aria-label="Cose per la casa">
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
            placeholder="Cosa (es. Divano angolare)"
            autoFocus
            className="min-h-11 rounded-full border border-line bg-white px-4 text-[0.95rem]"
          />
          <input
            type="text"
            value={room}
            onChange={(e) => setRoom(e.target.value)}
            placeholder="Stanza (es. Salotto)"
            list="furn-rooms"
            className="min-h-11 rounded-full border border-line bg-white px-4 text-[0.95rem]"
          />
          <datalist id="furn-rooms">
            {knownRooms.map((r) => (
              <option key={r} value={r} />
            ))}
          </datalist>
          <input
            type="text"
            inputMode="decimal"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="Prezzo stimato in € (facoltativo)"
            className="min-h-11 rounded-full border border-line bg-white px-4 text-[0.95rem]"
          />
          <input
            type="text"
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="Link (facoltativo)"
            className="min-h-11 rounded-full border border-line bg-white px-4 text-[0.95rem]"
          />
          {editing ? (
            <button
              type="button"
              onClick={removeEditing}
              className="flex min-h-11 items-center justify-center gap-2 rounded-full border border-bad/40 text-sm font-semibold text-bad"
            >
              <Trash2 size={16} aria-hidden />
              Elimina
            </button>
          ) : null}
          <div className="flex gap-2">
            <button type="button" onClick={closeForm} className="min-h-11 flex-1 rounded-full border border-line text-sm font-semibold">
              Annulla
            </button>
            <button type="submit" disabled={!title.trim()} className="min-h-11 flex-1 rounded-full bg-ink text-sm font-semibold text-white disabled:opacity-40">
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
          Aggiungi cosa da comprare
        </button>
      )}

      {items.length > 0 ? (
        <div className="mb-4 grid grid-cols-2 gap-2">
          <div className="rounded-[18px] border border-line bg-surface p-3">
            <p className="text-xs text-muted">Ancora da comprare</p>
            <p className="text-lg font-bold">{euro(sum(pending))}</p>
          </div>
          <div className="rounded-[18px] border border-line bg-surface p-3">
            <p className="text-xs text-muted">Già speso</p>
            <p className="text-lg font-bold">{euro(sum(done))}</p>
          </div>
        </div>
      ) : (
        <p className="py-8 text-center text-sm text-muted">Niente in lista. Aggiungi mobili, lampade, tende e tutto quello che serve per la casa.</p>
      )}

      {rooms.map((r) => {
        const inRoom = items.filter((f) => roomName(f) === r);
        const todo = inRoom.filter((f) => !isFurnBought(hs.entries, f.id));
        const had = inRoom.filter((f) => isFurnBought(hs.entries, f.id));
        const ordered = [...todo, ...had];
        return (
          <div key={r} className="mb-4">
            <div className="mb-1.5 flex items-baseline justify-between px-1">
              <h2 className="text-sm font-bold">{r}</h2>
              {sum(todo) > 0 ? <span className="text-xs text-muted">{euro(sum(todo))} da comprare</span> : null}
            </div>
            <ul className="overflow-hidden rounded-[22px] border border-line bg-surface">{ordered.map(renderRow)}</ul>
          </div>
        );
      })}
    </section>
  );
}
