"use client";

import { useEffect, useRef } from "react";
import { fetchMe, updateMe } from "../lib/api";
import { readSettings, type ReaderSettings } from "../lib/readerSettings";
import { useAuth } from "./useAuth";

const SAVE_DELAY = 1200;

/**
 * Réglages du lecteur gardés sur le compte : à la connexion, ceux du compte
 * remplacent ceux du navigateur ; ensuite chaque changement y est enregistré.
 * Sans compte, seul le navigateur les garde.
 */
export function useAccountSettings(settings: ReaderSettings, apply: (settings: Partial<ReaderSettings>) => void) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const loaded = useRef<number | null>(null);
  const saved = useRef("");
  const applyRef = useRef(apply);
  applyRef.current = apply;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  useEffect(() => {
    loaded.current = null;
    if (userId === null) return;
    let alive = true;
    fetchMe()
      .then((me) => {
        if (!alive) return;
        const stored = readSettings(me.preferences?.reader);
        saved.current = JSON.stringify({ ...settingsRef.current, ...stored });
        if (Object.keys(stored).length > 0) applyRef.current(stored);
        loaded.current = userId;
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [userId]);

  const snapshot = JSON.stringify(settings);

  useEffect(() => {
    if (userId === null || loaded.current !== userId || snapshot === saved.current) return;
    const timer = setTimeout(() => {
      saved.current = snapshot;
      updateMe({ preferences: { reader: JSON.parse(snapshot) } }).catch(() => {});
    }, SAVE_DELAY);
    return () => clearTimeout(timer);
  }, [snapshot, userId]);
}
