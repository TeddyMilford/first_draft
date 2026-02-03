import { computeImperfections, computeLineDrift } from "./transforms";

// Save cursor position as a character offset from the start of the editor
function saveCursor(editorEl) {
  const sel = window.getSelection();
  if (!sel.rangeCount) return null;
  const range = sel.getRangeAt(0);
  const preRange = document.createRange();
  preRange.selectNodeContents(editorEl);
  preRange.setEnd(range.startContainer, range.startOffset);
  return preRange.toString().length;
}

// Restore cursor to a character offset within the editor
function restoreCursor(editorEl, charOffset) {
  const walker = document.createTreeWalker(editorEl, NodeFilter.SHOW_TEXT);
  let counted = 0;
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const nodeLen = node.textContent.length;
    if (counted + nodeLen >= charOffset) {
      const sel = window.getSelection();
      const range = document.createRange();
      range.setStart(node, charOffset - counted);
      range.collapse(true);
      sel.removeAllRanges();
      sel.addRange(range);
      return;
    }
    counted += nodeLen;
  }
}

// Determine which paragraph (direct child index) a node belongs to
function getParagraphIndex(node, editorEl) {
  let current = node;
  while (current && current.parentNode !== editorEl) {
    current = current.parentNode;
  }
  if (!current) return 0;
  let index = 0;
  let sibling = editorEl.firstChild;
  while (sibling && sibling !== current) {
    index++;
    sibling = sibling.nextSibling;
  }
  return index;
}

// Wrap a text segment in a styled imperfection span
function createImperfectSpan(text, paragraphIndex, wordIndex) {
  const span = document.createElement("span");
  span.textContent = text;
  span.setAttribute("data-imperfect", "true");
  const styles = computeImperfections(text, paragraphIndex, wordIndex);
  span.style.transform = `rotate(${styles.rotation}deg) translateY(${styles.baselineShift}px)`;
  span.style.fontSize = `calc(1em + ${styles.fontSize}px)`;
  span.style.opacity = styles.opacity;
  span.style.display = "inline-block";
  return span;
}

export function applyImperfections(editorEl) {
  const sel = window.getSelection();
  const cursorNode =
    sel.rangeCount > 0 ? sel.getRangeAt(0).startContainer : null;
  const cursorOffset = sel.rangeCount > 0 ? sel.getRangeAt(0).startOffset : 0;

  // Save cursor position
  const savedOffset = saveCursor(editorEl);

  // Collect all text nodes first (walker gets invalidated by DOM changes)
  const textNodes = [];
  const walker = document.createTreeWalker(editorEl, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    textNodes.push(walker.currentNode);
  }

  let didModify = false;

  for (const textNode of textNodes) {
    // Skip if already inside a processed span
    if (
      textNode.parentElement &&
      textNode.parentElement.hasAttribute("data-imperfect")
    ) {
      continue;
    }

    // Skip whitespace-only nodes
    if (textNode.textContent.trim() === "") {
      continue;
    }

    // Determine if cursor is in this text node
    const cursorInNode = textNode === cursorNode;

    // Split into word/whitespace segments
    const fullText = textNode.textContent;
    const segments = fullText.match(/(\S+|\s+)/g);
    if (!segments) continue;

    // Figure out which segments are safe to process.
    // "Safe" means the cursor is NOT in that word.
    // We process all completed words (words the cursor has moved past).
    let safeBoundary = segments.length;
    if (cursorInNode) {
      let charPos = 0;
      for (let i = 0; i < segments.length; i++) {
        const segEnd = charPos + segments[i].length;
        if (cursorOffset >= charPos && cursorOffset <= segEnd) {
          if (/^\s+$/.test(segments[i])) {
            // Cursor is in whitespace — all words before this are safe
            safeBoundary = i + 1;
          } else {
            // Cursor is in a word — everything before this word is safe
            safeBoundary = i;
          }
          break;
        }
        charPos = segEnd;
      }
    }

    // If there are no safe segments to process, skip
    let hasSafeWord = false;
    for (let i = 0; i < safeBoundary; i++) {
      if (!/^\s+$/.test(segments[i])) {
        hasSafeWord = true;
        break;
      }
    }
    if (!hasSafeWord) continue;

    const paragraphIndex = getParagraphIndex(textNode, editorEl);

    // Find the paragraph container (direct child element of the editor).
    // If the text node is a direct child of the editor (no wrapping div/p),
    // use the editor itself as the container.
    let container = textNode.parentNode;
    while (
      container &&
      container !== editorEl &&
      container.parentNode !== editorEl
    ) {
      container = container.parentNode;
    }
    if (!container || container.nodeType !== Node.ELEMENT_NODE)
      container = editorEl;

    let wordIndex = 0;
    const existingSpans = container.querySelectorAll("[data-imperfect]");
    for (const span of existingSpans) {
      const position = span.compareDocumentPosition(textNode);
      if (position & Node.DOCUMENT_POSITION_FOLLOWING) {
        wordIndex++;
      }
    }

    const fragment = document.createDocumentFragment();

    for (let i = 0; i < segments.length; i++) {
      const segment = segments[i];

      if (i >= safeBoundary) {
        // Leave as bare text (cursor zone)
        fragment.appendChild(document.createTextNode(segment));
      } else if (/^\s+$/.test(segment)) {
        // Whitespace — keep as bare text node
        fragment.appendChild(document.createTextNode(segment));
      } else {
        // Word — wrap in imperfect span
        fragment.appendChild(
          createImperfectSpan(segment, paragraphIndex, wordIndex),
        );
        wordIndex++;
      }
    }

    textNode.parentNode.replaceChild(fragment, textNode);
    didModify = true;
  }

  // Apply line-level drift to each direct child (paragraph/div)
  let lineIndex = 0;
  for (const child of editorEl.childNodes) {
    if (
      child.nodeType === Node.ELEMENT_NODE &&
      !child.hasAttribute("data-line-drift")
    ) {
      const drift = computeLineDrift(lineIndex);
      child.style.transform = `rotate(${drift.rotation}deg) translate(${drift.translateX}px, ${drift.translateY}px)`;
      child.setAttribute("data-line-drift", "true");
    }
    lineIndex++;
  }

  // Restore cursor if we modified the DOM
  if (didModify && savedOffset !== null) {
    restoreCursor(editorEl, savedOffset);
  }
}
