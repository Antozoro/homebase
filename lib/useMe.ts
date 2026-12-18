"use client";

import { useCallback, useEffect, useState } from "react";
import type { PersonId } from "./types";

const KEY = "fpd:me:v1";

/** Legge dal telefono di chi è, senza passare da React. */
export function readStoredMe(): PersonId | null {
  try {
    const v = window.localStorage.getItem(KEY);
    return v === "antonio" || v === "gilda" ? v : null;
  } catch {
    return null;
  }
}

/** Di chi è questo telefono (Antonio o Gilda). Resta salvato solo su questo telefono. */
export function useMe() {
  const [me, setMeState] = useState<PersonId | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const v = window.localStorage.getItem(KEY);
      if (v === "antonio" || v === "gilda") setMeState(v);
    } catch {
      /* navigazione privata: si va avanti senza */
    }
    setLoaded(true);
  }, []);

  const setMe = useCallback((p: PersonId) => {
    setMeState(p);
    try {
      window.localStorage.setItem(KEY, p);
    } catch {
      /* ignora */
    }
  }, []);

  return { me, loaded, setMe };
}
