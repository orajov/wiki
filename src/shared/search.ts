import type { SectionId } from "./sections.ts";

export interface SearchEntry {
  section: SectionId;
  key: string;
  name: string;
  article: string;
}

export interface SearchHit {
  section: SectionId;
  key: string;
  name: string;
  snippet: string;
}

const RESULT_LIMIT = 40;
const SNIPPET_RADIUS = 48;

/** Visible article text: wiki links keep their label. */
export function plainArticle(article: string): string {
  return article.replace(/\[\[([^\[\]]+?)\]\]/g, "$1").replace(/\s+/g, " ").trim();
}

export function articleSnippet(article: string, query: string): string {
  const plain = plainArticle(article);
  if (plain === "") {
    return "";
  }
  const needle = query.trim().toLowerCase();
  const at = needle === "" ? -1 : plain.toLowerCase().indexOf(needle);
  if (at === -1) {
    return plain.length <= SNIPPET_RADIUS * 2 ? plain : `${plain.slice(0, SNIPPET_RADIUS * 2).trimEnd()}…`;
  }
  const start = Math.max(0, at - SNIPPET_RADIUS);
  const end = Math.min(plain.length, at + needle.length + SNIPPET_RADIUS);
  return `${start > 0 ? "…" : ""}${plain.slice(start, end).trim()}${end < plain.length ? "…" : ""}`;
}

function rank(entry: SearchEntry, query: string): number | null {
  const needle = query.toLowerCase();
  const name = entry.name.toLowerCase();
  const key = entry.key.toLowerCase();
  const article = plainArticle(entry.article).toLowerCase();
  if (name === needle) {
    return 0;
  }
  if (key === needle) {
    return 1;
  }
  if (name.startsWith(needle)) {
    return 2;
  }
  if (name.includes(needle)) {
    return 3;
  }
  if (key.includes(needle)) {
    return 4;
  }
  if (article.includes(needle)) {
    return 5;
  }
  return null;
}

/** Matches names, keys, and article text. Exact names come first. */
export function searchEntries(entries: readonly SearchEntry[], query: string): SearchHit[] {
  const needle = query.trim();
  if (needle === "") {
    return [];
  }
  return entries
    .map((entry) => ({ entry, score: rank(entry, needle) }))
    .filter((item): item is { entry: SearchEntry; score: number } => item.score !== null)
    .sort(
      (left, right) =>
        left.score - right.score || left.entry.name.localeCompare(right.entry.name) || left.entry.key.localeCompare(right.entry.key),
    )
    .slice(0, RESULT_LIMIT)
    .map(({ entry }) => ({
      section: entry.section,
      key: entry.key,
      name: entry.name,
      snippet: articleSnippet(entry.article, needle),
    }));
}
