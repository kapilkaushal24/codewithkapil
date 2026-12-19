"use client";

import { useEffect, useRef } from "react";
import type EasyMDE from "easymde";
import "easymde/dist/easymde.min.css";

/** EasyMDE Markdown editor (toolbar, preview, side-by-side), loaded only in the browser. */
export function MarkdownEditor({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) {
  const area = useRef<HTMLTextAreaElement>(null);
  const editor = useRef<EasyMDE | null>(null);
  const latest = useRef(onChange);
  useEffect(() => { latest.current = onChange; }, [onChange]);

  useEffect(() => {
    let disposed = false;
    import("easymde").then(({ default: Editor }) => {
      if (disposed || !area.current) return;
      const ed = new Editor({
        element: area.current, initialValue: value, spellChecker: false, autoDownloadFontAwesome: true, minHeight: "320px",
        renderingConfig: { codeSyntaxHighlighting: false }, status: ["lines", "words"],
        toolbar: ["bold", "italic", "heading-2", "heading-3", "|", "code", "quote", "unordered-list", "ordered-list", "table", "|", "link", "image", "|", "preview", "side-by-side", "fullscreen", "|", "guide"],
      });
      ed.codemirror.on("change", () => latest.current(ed.value()));
      editor.current = ed;
    });
    return () => { disposed = true; editor.current?.toTextArea(); editor.current?.cleanup(); editor.current = null; };
    // the editor owns its text after mount; outside changes are pushed in below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // When the item is reloaded (after a save), push the server's text into the editor.
  useEffect(() => {
    const ed = editor.current;
    if (ed && ed.value() !== value) ed.value(value);
  }, [value]);

  return <textarea ref={area} id={id} defaultValue={value} rows={18} />;
}
