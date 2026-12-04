"use client";

import "@blocknote/core/fonts/inter.css";
import "@blocknote/ariakit/style.css";
import { useEffect, useState } from "react";
import { useCreateBlockNote } from "@blocknote/react";
import { BlockNoteView } from "@blocknote/ariakit";
import { fr } from "@blocknote/core/locales";

// Éditeur mis en forme (titres, gras, listes, liens, « / » pour les blocs) qui
// produit du Markdown. Chargé côté client seulement ; remonter le composant
// (prop key) pour repartir d'un autre texte.
export default function MarkdownEditor({ initial, onChange, tall = false }: { initial: string; onChange: (markdown: string) => void; tall?: boolean }) {
  const editor = useCreateBlockNote({ dictionary: fr });
  const [start] = useState(initial);
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.getAttribute("data-theme") === "anaginosko-dark");
    if (!start.trim()) return;
    (async () => {
      const blocks = await editor.tryParseMarkdownToBlocks(start);
      editor.replaceBlocks(editor.document, blocks);
    })();
  }, [editor, start]);

  return (
    <div className={`rounded-box border border-base-300 bg-base-100 py-3 ${tall ? "[&_.bn-editor]:min-h-[24rem] wide:[&_.bn-editor]:min-h-[32rem]" : "[&_.bn-editor]:min-h-40"}`}>
      <BlockNoteView
        editor={editor}
        theme={dark ? "dark" : "light"}
        onChange={async () => onChange(await editor.blocksToMarkdownLossy(editor.document))}
      />
    </div>
  );
}
