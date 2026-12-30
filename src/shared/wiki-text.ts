import { resolveEntry, uniqueNames, type EntryIndex, type EntryRef } from "./entry-index.ts";

export interface TextPart {
  text: string;
  target: EntryRef | null;
}

const WIKI_LINK = /\[\[([^\[\]]+?)\]\]/g;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function pushText(parts: TextPart[], text: string): void {
  if (text === "") {
    return;
  }
  const last = parts.at(-1);
  if (last && last.target === null) {
    last.text += text;
    return;
  }
  parts.push({ text, target: null });
}

/** Blank lines start a new paragraph. Single newlines stay inside the paragraph. */
export function splitParagraphs(article: string): string[] {
  return article
    .replace(/\r\n/g, "\n")
    .split(/\n[ \t]*\n+/)
    .map((paragraph) => paragraph.replace(/^\n+|\n+$/g, ""))
    .filter((paragraph) => paragraph !== "");
}

/** Turns `[[Gamaj]]` and `[[gamaj]]` into links. Unresolved links stay as written. */
export function parseWikiLinks(text: string, index: EntryIndex): TextPart[] {
  const parts: TextPart[] = [];
  let cursor = 0;
  for (const match of text.matchAll(WIKI_LINK)) {
    const start = match.index ?? 0;
    pushText(parts, text.slice(cursor, start));
    const raw = match[0];
    const label = (match[1] ?? "").trim();
    const target = resolveEntry(index, label);
    if (target) {
      parts.push({ text: label, target });
    } else {
      pushText(parts, raw);
    }
    cursor = start + raw.length;
  }
  pushText(parts, text.slice(cursor));
  return parts;
}

/** Links unique entry names inside plain infobox text. */
export function linkEntryNames(text: string, index: EntryIndex): TextPart[] {
  const names = uniqueNames(index);
  if (names.length === 0 || text === "") {
    return text === "" ? [] : [{ text, target: null }];
  }
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}])(?:${names.map(escapeRegExp).join("|")})(?![\\p{L}\\p{N}])`,
    "giu",
  );
  const parts: TextPart[] = [];
  let cursor = 0;
  for (const match of text.matchAll(pattern)) {
    const start = match.index ?? 0;
    const label = match[0];
    pushText(parts, text.slice(cursor, start));
    const target = resolveEntry(index, label);
    if (target) {
      parts.push({ text: label, target });
    } else {
      pushText(parts, label);
    }
    cursor = start + label.length;
  }
  pushText(parts, text.slice(cursor));
  return parts;
}

/** Infobox values may use `[[links]]`, otherwise matching names become links. */
export function linkInfoboxValue(value: string, index: EntryIndex): TextPart[] {
  const parts: TextPart[] = [];
  for (const part of parseWikiLinks(value, index)) {
    if (part.target) {
      parts.push(part);
      continue;
    }
    for (const linked of linkEntryNames(part.text, index)) {
      if (linked.target) {
        parts.push(linked);
      } else {
        pushText(parts, linked.text);
      }
    }
  }
  return parts;
}
