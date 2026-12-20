"use client";

import { notifyEvent } from "@/lib/push";
import { useMemo, useState } from "react";
import { Check, ExternalLink, Pencil, Plus, Trash2 } from "lucide-react";
import { keys } from "@/lib/entries";
import { WHO_LABEL } from "@/lib/cleaning";
import type { PersonId } from "@/lib/types";
import { boughtBy, isBought, listWishes, safeUrl, serializeWish, type Wish } from "@/lib/wishes";
import type { Household } from "@/lib/useHousehold";

export function WishesView({ hs, me }: { hs: Household; me: PersonId | null }) {
  const wishes = useMemo(() => listWishes(hs.entries), [hs.entries]);

  const [filter, setFilter] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Wish | null>(null);
  const [title, setTitle] = useState("");
  const [forWhom, setForWhom] = useState("");
  const [link, setLink] = useState("");

  const people = [...new Set(wishes.map((w) => w.forWhom.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "it"));
  const shown = wishes.filter((w) => filter === null || w.forWhom.trim() === filter);
  const toBuy = shown.filter((w) => !isBought(hs.entries, w.id));
  const bought = shown.filter((w) => isBought(hs.entries, w.id));

  function closeForm() {
    setShowForm(false);
    setEditing(null);
    setTitle("");
    setForWhom("");
    setLink("");
  }

  function save() {
    const t = title.trim();
    if (!t) return;
    const id = editing?.id ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    hs.setEntry(keys.wish(id), serializeWish({ title: t, forWhom: forWhom.trim(), link: link.trim() }));
    if (!editing) notifyEvent(me, "wish_added", t);
    closeForm();
  }

  function startEdit(w: Wish) {
    setEditing(w);
    setTitle(w.title);
    setForWhom(w.forWhom);
    setLink(w.link);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function removeEditing() {
    if (!editing) return;
    if (!window.confirm(`Eliminare "${editing.title}"?`)) return;
    hs.setEntries([
      [keys.wish(editing.id), null],
      [keys.bought(editing.id), null],
    ]);
    closeForm();
  }

  const renderRow = (w: Wish, idx: number) => {
    const done = isBought(hs.entries, w.id);
    const by = boughtBy(hs.entries, w.id);
    const url = safeUrl(w.link);
    return (
      <li key={w.id} className={idx > 0 ? "border-t border-line" : ""}>
        <div className="flex min-h-16 items-center gap-1 pr-2 pl-3.5">
          <button
            type="button"
            role="checkbox"
            aria-checked={done}
            aria-label={`Segna "${w.title}" come ${done ? "da prendere" : "preso"}`}
            onClick={() => {
              hs.setEntry(keys.bought(w.id), done ? false : (me ?? true));
              if (!done) notifyEvent(me, "wish_bought", w.title);
            }}
            className="flex min-h-16 flex-1 items-center gap-3 text-left"
          >
            <span
              className={`grid size-6 shrink-0 place-items-center rounded-full border-2 ${
                done ? "border-ok bg-ok text-white" : "border-line"
              }`}
            >
              {done ? <Check size={14} strokeWidth={3} aria-hidden /> : null}
            </span>
            <span className="min-w-0 flex-1">
              <span className={`block truncate font-semibold ${done ? "text-muted line-through" : ""}`}>{w.title}</span>
              <span className="block truncate text-xs text-muted">
                {w.forWhom ? `Per ${w.forWhom}` : "Per noi"}
                {done && by ? ` · Preso da ${WHO_LABEL[by]}` : ""}
              </span>
            </span>
          </button>
          {url ? (
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Apri il link di ${w.title}`}
              className="grid size-10 shrink-0 place-items-center rounded-full text-muted"
            >
              <ExternalLink size={18} aria-hidden />
            </a>
          ) : null}
          <button
            type="button"
            onClick={() => startEdit(w)}
            aria-label={`Modifica ${w.title}`}
            className="grid size-10 shrink-0 place-items-center rounded-full text-muted"
          >
            <Pencil size={18} aria-hidden />
          </button>
        </div>
      </li>
    );
  };

  return (
    <section aria-label="Desideri e regali">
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
            placeholder="Cosa (es. Lampada da tavolo)"
            autoFocus
            className="min-h-11 rounded-full border border-line bg-white px-4 text-[0.95rem]"
          />
          <input
            type="text"
            value={forWhom}
            onChange={(e) => setForWhom(e.target.value)}
            placeholder="Per chi (vuoto = per noi)"
            list="wish-people"
            className="min-h-11 rounded-full border border-line bg-white px-4 text-[0.95rem]"
          />
          <datalist id="wish-people">
            {people.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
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
          Aggiungi desiderio
        </button>
      )}

      {people.length > 0 ? (
        <div className="mb-3 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filtra per persona">
          {[null, ...people].map((p) => (
            <button
              key={p ?? "tutti"}
              type="button"
              onClick={() => setFilter(p)}
              aria-pressed={filter === p}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-semibold ${
                filter === p ? "border-ink bg-ink text-white" : "border-line bg-surface"
              }`}
            >
              {p ?? "Tutti"}
            </button>
          ))}
        </div>
      ) : null}

      {wishes.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted">Nessun desiderio. Aggiungi un&apos;idea regalo o qualcosa che vorreste per casa.</p>
      ) : null}

      {toBuy.length > 0 ? (
        <>
          <h2 className="mb-1.5 px-1 text-sm font-bold">Da prendere</h2>
          <ul className="mb-4 overflow-hidden rounded-[22px] border border-line bg-surface">{toBuy.map(renderRow)}</ul>
        </>
      ) : null}

      {bought.length > 0 ? (
        <>
          <h2 className="mb-1.5 px-1 text-sm font-bold">Presi</h2>
          <ul className="overflow-hidden rounded-[22px] border border-line bg-surface">{bought.map(renderRow)}</ul>
        </>
      ) : null}
    </section>
  );
}
