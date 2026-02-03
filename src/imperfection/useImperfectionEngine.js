import { useEffect, useRef, useCallback } from "react";
import { applyImperfections } from "./applyImperfections";

export function useImperfectionEngine(editorRef, options = {}) {
  const { debounceMs = 120, enabled = true } = options;

  const timerRef = useRef(null);
  const isComposingRef = useRef(false);

  const processEditor = useCallback(() => {
    if (!editorRef.current || !enabled || isComposingRef.current) return;
    applyImperfections(editorRef.current);
  }, [editorRef, enabled]);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor || !enabled) return;

    const handleInput = () => {
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(processEditor, debounceMs);
    };

    const handleCompositionStart = () => {
      isComposingRef.current = true;
    };

    const handleCompositionEnd = () => {
      isComposingRef.current = false;
      // Process after composition finishes
      handleInput();
    };

    editor.addEventListener("input", handleInput);
    editor.addEventListener("compositionstart", handleCompositionStart);
    editor.addEventListener("compositionend", handleCompositionEnd);

    return () => {
      editor.removeEventListener("input", handleInput);
      editor.removeEventListener("compositionstart", handleCompositionStart);
      editor.removeEventListener("compositionend", handleCompositionEnd);
      clearTimeout(timerRef.current);
    };
  }, [editorRef, enabled, debounceMs, processEditor]);
}
