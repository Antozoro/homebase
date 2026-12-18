"use client";

import { useRef, useState } from "react";
import { Download, Upload } from "lucide-react";
import { backupFileName, buildBackup, parseBackup } from "@/lib/backup";
import type { Household } from "@/lib/useHousehold";

export function BackupCard({ hs }: { hs: Household }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function exportBackup() {
    const name = backupFileName();
    const blob = new Blob([JSON.stringify(buildBackup(hs.entries), null, 1)], { type: "application/json" });
    const file = new File([blob], name, { type: "application/json" });
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: "Backup Homebase" });
        setMsg("Backup pronto.");
        return;
      }
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMsg("Backup scaricato.");
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const parsed = parseBackup(await file.text());
    if (!parsed.ok) {
      setMsg(parsed.error);
      return;
    }
    const ok = window.confirm(
      `Ripristinare ${parsed.entries.length} voci dal backup? Quello che c'è nel backup sostituisce le voci uguali di adesso; il resto resta com'è.`,
    );
    if (!ok) return;
    hs.setEntries(parsed.entries);
    setMsg(`Ripristinate ${parsed.entries.length} voci.`);
  }

  return (
    <div className="mt-6 rounded-[22px] border border-line bg-surface p-3">
      <p className="px-1 text-sm font-bold">Backup dei dati</p>
      <p className="mt-0.5 px-1 text-xs text-muted">
        Spesa, bollette, pulizie, calendario, promemoria, desideri e cose per casa in un unico file.
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => void exportBackup()}
          className="flex min-h-11 items-center justify-center gap-2 rounded-full bg-ink text-sm font-semibold text-white"
        >
          <Download size={16} aria-hidden />
          Esporta
        </button>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="flex min-h-11 items-center justify-center gap-2 rounded-full border border-line text-sm font-semibold"
        >
          <Upload size={16} aria-hidden />
          Ripristina
        </button>
      </div>
      <input ref={fileRef} type="file" accept="application/json,.json" onChange={(e) => void onFile(e)} className="hidden" />
      {msg ? (
        <p className="mt-2 px-1 text-xs text-muted" role="status">
          {msg}
        </p>
      ) : null}
    </div>
  );
}
