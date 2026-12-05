"use client";

import { useEffect, useRef, useState } from "react";
import { fetchMe, getToken, updateMe } from "../lib/api";
import { readSettings, type ReaderSettings } from "../lib/readerSettings";
import { useAuth } from "./useAuth";
import type { Store } from "./usePersistentState";

const SAVE_DELAY = 1200;

// Sans compte, les réglages tiennent le temps de l'onglet. Avec un compte, le
// navigateur en garde une copie pour les afficher avant la réponse du serveur.
export const settingsStore: Store = {
  read: (key) => sessionStorage.getItem(key) ?? (getToken() ? localStorage.getItem(key) : null),
  write: (key, value) => {
    sessionStorage.setItem(key, value);
    if (getToken()) localStorage.setItem(key, value);
  },
};

/**
 * Réglages du lecteur gardés sur le compte : à la connexion, ceux du compte
 * remplacent ceux de la visite ; ensuite chaque changement y est enregistré.
 * Un compte encore sans réglages reçoit ceux de la visite en cours.
 */
export function useAccountSettings(settings: ReaderSettings, apply: (settings: Partial<ReaderSettings>) => void) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [loaded, setLoaded] = useState<number | null>(null);
  const [state, setState] = useState<"saving" | "saved" | "error">("saved");
  const saved = useRef("");
  const applyRef = useRef(apply);
  applyRef.current = apply;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  useEffect(() => {
    setLoaded(null);
    if (userId === null) return;
    let alive = true;
    fetchMe()
      .then((me) => {
        if (!alive) return;
        const stored = readSettings(me.preferences?.reader);
        const known = Object.keys(stored).length > 0;
        saved.current = known ? JSON.stringify({ ...settingsRef.current, ...stored }) : "";
        if (known) applyRef.current(stored);
        setLoaded(userId);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [userId]);

  const snapshot = JSON.stringify(settings);

  useEffect(() => {
    if (userId === null || loaded !== userId || snapshot === saved.current) return;
    setState("saving");
    const timer = setTimeout(() => {
      saved.current = snapshot;
      updateMe({ preferences: { reader: JSON.parse(snapshot) } })
        .then(() => setState("saved"))
        .catch(() => {
          saved.current = "";
          setState("error");
        });
    }, SAVE_DELAY);
    return () => clearTimeout(timer);
  }, [snapshot, userId, loaded]);

  return state;
}
