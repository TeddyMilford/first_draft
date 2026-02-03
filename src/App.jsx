import { useRef, useEffect, useState } from "react";
import { useImperfectionEngine } from "./imperfection/useImperfectionEngine";
import { exportAsDocx } from "./utils/exportDocx";
import "./App.css";

function App() {
  const editorRef = useRef(null);
  const [saveStatus, setSaveStatus] = useState(null);

  useImperfectionEngine(editorRef);

  useEffect(() => {
    if (editorRef.current) {
      editorRef.current.focus();
    }
  }, []);

  // Clear save status after a delay
  useEffect(() => {
    if (saveStatus) {
      const timer = setTimeout(() => setSaveStatus(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [saveStatus]);

  async function handleSaveAsDocx() {
    try {
      setSaveStatus({ type: "saving", message: "Saving..." });
      const filePath = await exportAsDocx(editorRef.current);
      if (filePath) {
        setSaveStatus({ type: "success", message: "Saved!" });
      } else {
        // User cancelled
        setSaveStatus(null);
      }
    } catch (error) {
      console.error("Failed to save DOCX:", error);
      setSaveStatus({ type: "error", message: "Failed to save" });
    }
  }

  function handleKeyDown(e) {
    if (e.key === "Tab") {
      e.preventDefault();
      document.execCommand("insertText", false, "\t");
    }
    // Cmd+Shift+R (Mac) / Ctrl+Shift+R (other): toggle red text like a dual-band typewriter
    if (e.key === "R" && (e.metaKey || e.ctrlKey) && e.shiftKey) {
      e.preventDefault();
      const sel = window.getSelection();
      if (!sel.rangeCount) return;
      const currentColor = document.queryCommandValue("foreColor");
      // Toggle between red and default
      const isRed =
        currentColor === "rgb(220, 38, 38)" || currentColor === "dc2626";
      document.execCommand("foreColor", false, isRed ? "inherit" : "#dc2626");
    }
    // Cmd+Shift+S (Mac) / Ctrl+Shift+S (other): save as DOCX
    if (e.key === "S" && (e.metaKey || e.ctrlKey) && e.shiftKey) {
      e.preventDefault();
      handleSaveAsDocx();
    }
  }

  return (
    <main className="flex justify-center h-screen m-0 p-0 bg-stone-50 dark:bg-stone-900 relative">
      {/* Save status indicator */}
      {saveStatus && (
        <div
          className={`absolute top-4 right-4 px-4 py-2 rounded-lg text-sm font-medium transition-opacity duration-300 ${
            saveStatus.type === "saving"
              ? "bg-stone-200 dark:bg-stone-700 text-stone-600 dark:text-stone-300"
              : saveStatus.type === "success"
                ? "bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300"
                : "bg-red-100 dark:bg-red-900 text-red-700 dark:text-red-300"
          }`}
        >
          {saveStatus.message}
        </div>
      )}
      <div
        ref={editorRef}
        className="editor w-full max-w-3xl h-full px-10 pt-20 pb-40 outline-none overflow-y-auto whitespace-pre-wrap break-words font-serif text-lg leading-relaxed text-stone-800 dark:text-stone-200 empty:before:content-[attr(data-placeholder)] empty:before:text-stone-400 empty:before:italic empty:before:pointer-events-none"
        contentEditable
        spellCheck={false}
        onKeyDown={handleKeyDown}
        data-placeholder="Start writing..."
      />
    </main>
  );
}

export default App;
