import { useEffect, useRef, useState } from "react";

// État persistant dans localStorage, sûr pour le SSR/hydratation : la PREMIÈRE
// peinture rend toujours `initial` (identique au rendu serveur), puis on lit
// localStorage après le montage. Sinon le rendu client diffèrerait du serveur
// (React #418).
export type Store = { read: (key: string) => string | null; write: (key: string, value: string) => void };

const browserStore: Store = {
  read: (key) => localStorage.getItem(key),
  write: (key, value) => localStorage.setItem(key, value),
};

export function usePersistentState<T>(key: string, initial: T, store: Store = browserStore) {
  const [value, setValue] = useState<T>(initial);

  // Lecture de la valeur stockée, une fois monté côté client.
  useEffect(() => {
    try {
      const raw = store.read(key);
      if (raw !== null) setValue(JSON.parse(raw) as T);
    } catch {
      /* ignore : localStorage indisponible (SSR, mode privé) */
    }
  }, [key, store]);

  // Persiste les changements ultérieurs. On saute le premier passage pour ne
  // pas écraser la valeur stockée avant de l'avoir lue ci-dessus.
  const firstWrite = useRef(true);
  useEffect(() => {
    if (firstWrite.current) {
      firstWrite.current = false;
      return;
    }
    try {
      store.write(key, JSON.stringify(value));
    } catch {
      /* ignore quota / mode privé */
    }
  }, [key, value, store]);

  return [value, setValue] as const;
}
