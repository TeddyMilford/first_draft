import { invoke } from "@tauri-apps/api/core";
import { save } from "@tauri-apps/plugin-dialog";

/**
 * Extracts the computed text color from an element, normalizing various formats.
 */
function getTextColor(element) {
  const style = window.getComputedStyle(element);
  const color = style.color;

  // Return null for default/inherit colors (black text)
  if (!color || color === "inherit" || color === "initial") {
    return null;
  }

  // Check if it's black (default) - we don't need to set color for black
  if (color === "rgb(0, 0, 0)" || color === "#000000") {
    return null;
  }

  return color;
}

/**
 * Checks if an element or its ancestors have a specific style property.
 */
function hasStyle(element, checkFn) {
  let current = element;
  while (current && current.nodeType === Node.ELEMENT_NODE) {
    if (checkFn(current)) {
      return true;
    }
    current = current.parentElement;
  }
  return false;
}

/**
 * Checks if text is bold (via tag or computed style).
 */
function isBold(element) {
  return hasStyle(element, (el) => {
    const tagName = el.tagName?.toLowerCase();
    if (tagName === "b" || tagName === "strong") return true;
    const weight = window.getComputedStyle(el).fontWeight;
    return weight === "bold" || parseInt(weight) >= 700;
  });
}

/**
 * Checks if text is italic (via tag or computed style).
 */
function isItalic(element) {
  return hasStyle(element, (el) => {
    const tagName = el.tagName?.toLowerCase();
    if (tagName === "i" || tagName === "em") return true;
    return window.getComputedStyle(el).fontStyle === "italic";
  });
}

/**
 * Checks if text is underlined (via tag or computed style).
 */
function isUnderline(element) {
  return hasStyle(element, (el) => {
    const tagName = el.tagName?.toLowerCase();
    if (tagName === "u") return true;
    return window.getComputedStyle(el).textDecoration.includes("underline");
  });
}

/**
 * Recursively extracts text segments with formatting from a DOM node.
 */
function extractSegments(node, segments = []) {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent;
    if (text) {
      const parent = node.parentElement;
      segments.push({
        text,
        bold: parent ? isBold(parent) : false,
        italic: parent ? isItalic(parent) : false,
        underline: parent ? isUnderline(parent) : false,
        color: parent ? getTextColor(parent) : null,
      });
    }
  } else if (node.nodeType === Node.ELEMENT_NODE) {
    // Handle <br> as a newline within the paragraph
    if (node.tagName?.toLowerCase() === "br") {
      segments.push({
        text: "\n",
        bold: false,
        italic: false,
        underline: false,
        color: null,
      });
    } else {
      for (const child of node.childNodes) {
        extractSegments(child, segments);
      }
    }
  }
  return segments;
}

/**
 * Parses the contentEditable div into a structured document format.
 * Handles various paragraph representations: <p>, <div>, and plain text with <br>.
 */
function parseEditorContent(editorElement) {
  const paragraphs = [];
  const children = Array.from(editorElement.childNodes);

  if (children.length === 0) {
    return { paragraphs: [] };
  }

  // Check if content is structured with block elements or is flat text
  const hasBlockElements = children.some(
    (child) =>
      child.nodeType === Node.ELEMENT_NODE &&
      ["P", "DIV", "H1", "H2", "H3", "H4", "H5", "H6"].includes(child.tagName),
  );

  if (hasBlockElements) {
    // Process block elements as separate paragraphs
    for (const child of children) {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const tagName = child.tagName;
        if (
          ["P", "DIV", "H1", "H2", "H3", "H4", "H5", "H6"].includes(tagName)
        ) {
          const segments = extractSegments(child);
          if (segments.length > 0) {
            paragraphs.push({ segments });
          }
        }
      } else if (
        child.nodeType === Node.TEXT_NODE &&
        child.textContent.trim()
      ) {
        // Inline text between block elements
        paragraphs.push({
          segments: [
            {
              text: child.textContent,
              bold: false,
              italic: false,
              underline: false,
              color: null,
            },
          ],
        });
      }
    }
  } else {
    // Flat content - split by line breaks or treat as single paragraph
    const segments = extractSegments(editorElement);

    // Split segments by newlines to create paragraphs
    let currentParagraph = { segments: [] };

    for (const segment of segments) {
      if (segment.text.includes("\n")) {
        const parts = segment.text.split("\n");
        parts.forEach((part, index) => {
          if (part) {
            currentParagraph.segments.push({
              ...segment,
              text: part,
            });
          }
          if (index < parts.length - 1) {
            // End of a line, push current paragraph and start new one
            if (currentParagraph.segments.length > 0) {
              paragraphs.push(currentParagraph);
            }
            currentParagraph = { segments: [] };
          }
        });
      } else {
        currentParagraph.segments.push(segment);
      }
    }

    // Don't forget the last paragraph
    if (currentParagraph.segments.length > 0) {
      paragraphs.push(currentParagraph);
    }
  }

  // If no paragraphs were created, add an empty one
  if (paragraphs.length === 0) {
    paragraphs.push({
      segments: [
        { text: "", bold: false, italic: false, underline: false, color: null },
      ],
    });
  }

  return { paragraphs };
}

/**
 * Exports the editor content as a DOCX file.
 * Opens a save dialog and writes the file using Tauri.
 */
export async function exportAsDocx(editorElement) {
  if (!editorElement) {
    throw new Error("Editor element not found");
  }

  // Parse the editor content
  const content = parseEditorContent(editorElement);

  // Open save dialog
  const filePath = await save({
    defaultPath: "document.docx",
    filters: [
      {
        name: "Word Document",
        extensions: ["docx"],
      },
    ],
  });

  // User cancelled the dialog
  if (!filePath) {
    return null;
  }

  // Ensure the path ends with .docx
  const finalPath = filePath.endsWith(".docx") ? filePath : `${filePath}.docx`;

  // Call the Rust backend to create the DOCX
  await invoke("save_as_docx", {
    content,
    path: finalPath,
  });

  return finalPath;
}
