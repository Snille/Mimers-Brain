// Pure helpers for smart ingest. The network-backed extraction lives in lib.mjs;
// keeping validation and fallback splitting here makes the safety rules easy to
// test without a database or an AI provider.

import { memoryLimit } from "./memory-model.mjs";

export const MAX_INGEST_CANDIDATES = 30;
// The longest atom: one below the memory limit from Settings, because a
// memory must stay below it. A longer atom would be refused when saved.
export const maxAtomLength = () => memoryLimit() - 1;

const clean = (value) => String(value ?? "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();

// A sentence longer than an atom is cut between words; a word longer than an
// atom (a pasted blob) is cut where it must.
function wordChunks(text, max) {
  const out = [];
  let current = "";
  for (const word of text.split(/\s+/)) {
    for (let i = 0; i < word.length; i += max) {
      const piece = word.slice(i, i + max);
      if (current && `${current} ${piece}`.length > max) { out.push(current); current = piece; }
      else current = current ? `${current} ${piece}` : piece;
    }
  }
  if (current) out.push(current);
  return out;
}

function sentenceChunks(text) {
  const max = maxAtomLength();
  const sentences = text.split(/(?<=[.!?])\s+(?=[\p{Lu}\d#])/u).map(clean).filter(Boolean)
    .flatMap((sentence) => (sentence.length > max ? wordChunks(sentence, max) : [sentence]));
  const chunks = [];
  let current = "";
  for (const sentence of sentences.length ? sentences : [text]) {
    if (current && `${current} ${sentence}`.length > max) {
      chunks.push(current);
      current = sentence;
    } else {
      current = clean(`${current} ${sentence}`);
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

export function fallbackAtoms(source) {
  const text = clean(source);
  if (!text) return [];
  const max = maxAtomLength();
  const paragraphs = text.split(/\n\s*\n/).map(clean).filter(Boolean);
  const raw = paragraphs.flatMap((part) => part.length > max ? sentenceChunks(part) : [part]);
  const merged = [];
  for (const part of raw) {
    const last = merged.at(-1);
    // A heading or tiny fragment needs its following paragraph to be useful on
    // its own. Never merge beyond the atom size cap.
    if (last && (last.length < 120 || part.length < 120) && `${last}\n\n${part}`.length <= max)
      merged[merged.length - 1] = `${last}\n\n${part}`;
    else merged.push(part);
  }
  return [...new Set(merged)].slice(0, MAX_INGEST_CANDIDATES);
}

// With `split` (the preview), a candidate over the memory limit is cut into
// several, so a model's long answer never becomes a memory that is too long.
// Without it (apply), such a candidate is refused: the person reviewed that
// text, and it is not cut behind their back.
export function normalisePreviewCandidates(items, { split = false } = {}) {
  if (!Array.isArray(items)) throw new Error("Smart ingest must return an array of memories");
  const max = maxAtomLength();
  const seen = new Set();
  const out = [];
  for (const raw of items) {
    const item = typeof raw === "string" ? { content: raw } : (raw || {});
    const whole = clean(item.content);
    if (!whole) continue;
    if (whole.length > max && !split) {
      const err = new Error(`Each memory must be below ${memoryLimit()} characters; one has ${whole.length}`);
      err.status = 400;
      throw err;
    }
    const metadata = item.metadata && typeof item.metadata === "object" ? item.metadata : {};
    for (const content of whole.length > max ? sentenceChunks(whole) : [whole]) {
      const key = content.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ content, metadata });
      if (out.length >= MAX_INGEST_CANDIDATES) break;
    }
    if (out.length >= MAX_INGEST_CANDIDATES) break;
  }
  if (!out.length) throw new Error("Smart ingest produced no usable memories");
  return out;
}
