"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Lock, MessageCircle, Plus, Trash2 } from "lucide-react";
import { DAY_LABELS, DAY_SHORT } from "@/lib/config";
import { getMode, isHiddenItem, keys, listCustomItems } from "@/lib/entries";
import type { Household } from "@/lib/useHousehold";
import type { EntryValue } from "@/lib/types";
import { formatGrams } from "@/utils/ingredients";
import { buildShopping, buildShoppingText, buildVegetables } from "@/utils/shopping";

/** Identificatore di settimana ISO (Lun-Dom), es. "2026-W51". */
function isoWeekId(d: Date): string {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - dayNum + 3);
  const firstThursday = new Date(Date.UTC(date.getUTCFullYear(), 0, 4));
  const firstDayNum = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - firstDayNum + 3);
  const weekNum = 1 + Math.round((date.getTime() - firstThursday.getTime()) / (7 * 86400000));
  return `${date.getUTCFullYear()}-W${String(weekNum).padStart(2, "0")}`;
}

export function ShoppingView({ hs }: { hs: Household }) {
  const items = useMemo(() => buildShopping(hs.week), [hs.week]);
  const vegetables = useMemo(() => buildVegetables(hs.entries), [hs.entries]);
  const customItems = useMemo(() => listCustomItems(hs.entries), [hs.entries]);
  const [newItem, setNewItem] = useState("");
  const [showHidden, setShowHidden] = useState(false);

  const isChecked = (key: string) => hs.entries[keys.check(key)]?.v === true;
  const vegKey = (name: string) => `verdura:${name.toLowerCase()}`;

  // Ogni lunedì (nuova settimana ISO) azzera da sola le spunte della spesa precedente.
  useEffect(() => {
    if (!hs.ready) return;
    const current = isoWeekId(new Date());
    if (hs.entries[keys.checkWeek]?.v === current) return;
    const updates: [string, EntryValue][] = Object.keys(hs.entries)
      .filter((k) => k.startsWith("check:") && hs.entries[k]?.v === true)
      .map((k) => [k, false]);
    updates.push([keys.checkWeek, current]);
    hs.setEntries(updates);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hs.ready, hs.entries[keys.checkWeek]?.v]);

  const visibleAuto = items.filter((i) => !isHiddenItem(hs.entries, i.key));
  const hiddenAuto = items.filter((i) => isHiddenItem(hs.entries, i.key));

  const rows = useMemo(
    () => [
      ...visibleAuto.map((i) => ({
        key: i.key,
        name: i.name,
        grams: i.grams as number | undefined,
        onRemove: () => hs.setEntry(keys.hidden(i.key), true),
      })),
      ...customItems.map((c) => ({
        key: `custom:${c.id}`,
        name: c.name,
        grams: undefined as number | undefined,
        onRemove: () => {
          hs.setEntry(keys.custom(c.id), null);
          hs.setEntry(keys.check(`custom:${c.id}`), null);
        },
      })),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [visibleAuto, customItems],
  );

  const allKeys = [...rows.map((r) => r.key), ...vegetables.map(vegKey)];
  const checkedCount = allKeys.filter((k) => isChecked(k)).length;
  const sorted = [...rows].sort((a, b) => {
    const ca = Number(isChecked(a.key));
    const cb = Number(isChecked(b.key));
    if (ca !== cb) return ca - cb;
    return a.name.localeCompare(b.name, "it");
  });
  const shareText = useMemo(
    () => buildShoppingText(rows.map((r) => ({ name: r.name, grams: r.grams })), vegetables),
    [rows, vegetables],
  );

  const resetChecks = () => {
    for (const k of allKeys) if (isChecked(k)) hs.setEntry(keys.check(k), false);
  };

  const addItem = () => {
    const name = newItem.trim();
    if (!name) return;
    const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    hs.setEntry(keys.custom(id), name);
    setNewItem("");
  };

  const sendWhatsApp = () => {
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, "_blank");
  };

  return (
    <div className="space-y-4">
      <section aria-labelledby="week-antonio" className="rounded-[22px] border border-line bg-surface p-3">
        <h2 id="week-antonio" className="text-sm font-bold text-antonio">
          Giorni di Antonio
        </h2>
        <p className="mt-0.5 text-xs text-muted">Tocca un giorno per passare da ON (allenamento) a OFF (riposo).</p>
        <div className="mt-2 grid grid-cols-7 gap-1">
          {DAY_SHORT.map((d, i) => {
            const locked = hs.week.days[i].locked;
            const on = getMode(hs.entries, i) === "ON";
            return (
              <button
                key={d}
                type="button"
                aria-pressed={on}
                disabled={locked}
                aria-label={`${DAY_LABELS[i]}: ${on ? "ON, allenamento" : "OFF, riposo"}${locked ? ", giorno salvato" : ""}`}
                onClick={() => hs.setEntry(keys.mode(i), on ? "OFF" : "ON")}
                className={`relative flex min-h-14 flex-col items-center justify-center rounded-xl text-xs font-semibold disabled:opacity-60 ${
                  on ? "bg-antonio text-white" : "border border-line bg-canvas text-ink"
                }`}
              >
                <span>{d}</span>
                {locked && <Lock size={10} className="absolute top-1 right-1" aria-hidden />}
                <span className="text-base leading-none" aria-hidden>
                  {on ? "💪" : "☕"}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="shopping-title">
        <div className="mb-2 flex items-end justify-between gap-3 px-1">
          <div>
            <h2 id="shopping-title" className="text-lg font-bold">
              Spesa della settimana
            </h2>
            <p className="text-xs text-muted">
              {checkedCount} di {allKeys.length} nel carrello
            </p>
          </div>
          <button
            type="button"
            onClick={resetChecks}
            disabled={checkedCount === 0}
            className="min-h-10 rounded-full border border-line px-3 text-sm font-semibold disabled:opacity-40"
          >
            Azzera spunte
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            addItem();
          }}
          className="mb-2 flex gap-2"
        >
          <input
            type="text"
            value={newItem}
            onChange={(e) => setNewItem(e.target.value)}
            placeholder="Aggiungi un articolo…"
            className="min-h-11 flex-1 rounded-full border border-line bg-surface px-4 text-[0.95rem]"
          />
          <button
            type="submit"
            disabled={!newItem.trim()}
            aria-label="Aggiungi articolo"
            className="grid min-h-11 min-w-11 place-items-center rounded-full bg-ink text-white disabled:opacity-40"
          >
            <Plus size={20} aria-hidden />
          </button>
        </form>

        <button
          type="button"
          onClick={sendWhatsApp}
          className="mb-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[#25D366] px-4 text-sm font-semibold text-white"
        >
          <MessageCircle size={18} aria-hidden />
          Invia su WhatsApp
        </button>

        <ul className="overflow-hidden rounded-[22px] border border-line bg-surface">
          {sorted.map((item, idx) => {
            const checked = isChecked(item.key);
            return (
              <li key={item.key} className={idx > 0 ? "border-t border-line" : ""}>
                <div className="flex min-h-14 w-full items-center gap-2 pr-2 pl-3.5">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    onClick={() => hs.setEntry(keys.check(item.key), !checked)}
                    className="flex min-h-14 flex-1 items-center gap-3 text-left"
                  >
                    <span
                      className={`grid size-6 shrink-0 place-items-center rounded-md border-2 ${
                        checked ? "border-ok bg-ok text-white" : "border-muted"
                      }`}
                      aria-hidden
                    >
                      {checked && <Check size={16} strokeWidth={3} />}
                    </span>
                    <span className={`flex-1 text-[0.98rem] font-medium ${checked ? "text-muted line-through" : ""}`}>
                      {item.name}
                    </span>
                    {item.grams != null && (
                      <span className={`text-[1.05rem] font-bold tabular-nums ${checked ? "text-muted" : ""}`}>
                        {formatGrams(item.grams)}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={item.onRemove}
                    aria-label={`Rimuovi ${item.name}`}
                    className="grid size-9 shrink-0 place-items-center rounded-full text-muted"
                  >
                    <Trash2 size={16} aria-hidden />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>

        {hiddenAuto.length > 0 && (
          <div className="mt-2 px-1">
            <button
              type="button"
              onClick={() => setShowHidden((v) => !v)}
              className="text-xs font-semibold text-muted underline-offset-2"
            >
              {showHidden ? "Nascondi" : `Nascosti (${hiddenAuto.length})`}
            </button>
            {showHidden && (
              <ul className="mt-2 overflow-hidden rounded-[18px] border border-line">
                {hiddenAuto.map((item, idx) => (
                  <li key={item.key} className={idx > 0 ? "border-t border-line" : ""}>
                    <div className="flex min-h-11 items-center justify-between gap-2 bg-surface px-3 text-sm text-muted">
                      <span>{item.name}</span>
                      <button
                        type="button"
                        onClick={() => hs.setEntry(keys.hidden(item.key), null)}
                        className="text-xs font-semibold text-ink underline"
                      >
                        Ripristina
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      {vegetables.length > 0 && (
        <section aria-labelledby="veg-title">
          <div className="mb-2 px-1">
            <h2 id="veg-title" className="text-lg font-bold">
              Verdure
            </h2>
            <p className="text-xs text-muted">Libere, senza quantità.</p>
          </div>
          <ul className="overflow-hidden rounded-[22px] border border-line bg-surface">
            {vegetables.map((name, idx) => {
              const k = vegKey(name);
              const checked = isChecked(k);
              return (
                <li key={k} className={idx > 0 ? "border-t border-line" : ""}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    onClick={() => hs.setEntry(keys.check(k), !checked)}
                    className="flex min-h-14 w-full items-center gap-3 px-3.5 text-left"
                  >
                    <span
                      className={`grid size-6 shrink-0 place-items-center rounded-md border-2 ${
                        checked ? "border-ok bg-ok text-white" : "border-muted"
                      }`}
                      aria-hidden
                    >
                      {checked && <Check size={16} strokeWidth={3} />}
                    </span>
                    <span className={`flex-1 text-[0.98rem] font-medium ${checked ? "text-muted line-through" : ""}`}>{name}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
