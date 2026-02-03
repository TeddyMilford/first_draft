// Deterministic hash (djb2 variant) seeded on word text + position
function hashWord(text, paragraphIndex, wordIndex) {
  let hash = 5381;
  const input = `${text}:${paragraphIndex}:${wordIndex}`;
  for (let i = 0; i < input.length; i++) {
    hash = ((hash << 5) + hash + input.charCodeAt(i)) | 0;
  }
  return hash;
}

// Map a hash to a float within [min, max]
function hashToRange(hash, min, max) {
  const normalized = (((hash % 10000) + 10000) % 10000) / 10000;
  return min + normalized * (max - min);
}

// Compute all visual transforms for a single word.
// Each property uses a different hash multiplier so rotation,
// size, baseline, and opacity are decorrelated.
export function computeImperfections(text, paragraphIndex, wordIndex) {
  const h = hashWord(text, paragraphIndex, wordIndex);
  return {
    rotation: hashToRange(h, -2.75, 2.75),
    fontSize: hashToRange(h * 7, -1.5, 1.5),
    baselineShift: hashToRange(h * 13, -1.2, 1.2),
    opacity: hashToRange(h * 19, 0.88, 1.0),
  };
}

// Compute line-level drift for a paragraph/line.
// Makes each line tilt, shift horizontally, and shift vertically
// like handwritten lines on unlined paper.
export function computeLineDrift(lineIndex) {
  const h = hashWord("line", lineIndex, 0);
  return {
    rotation: hashToRange(h, -0.8, 0.8),
    translateX: hashToRange(h * 3, -6, 6),
    translateY: hashToRange(h * 11, -2, 2),
  };
}
