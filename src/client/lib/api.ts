import type { SearchEntry } from "../../shared/search.ts";
import type { SectionId } from "../../shared/sections.ts";
import type { ApiError, EntryDetail, TreeNode } from "../../shared/types.ts";
import { contentUrl, wikiStatic } from "./paths.ts";

async function request(path: string, init?: RequestInit): Promise<Response> {
  const file = wikiStatic ? `${path}.json` : path;
  const response = await fetch(contentUrl(`/api/${file}`), init);
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ApiError | null;
    throw new Error(body?.error ?? `Request failed (${response.status}).`);
  }
  return response;
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  return (await request(path, init)).json() as Promise<T>;
}

export function fetchTree(section: SectionId): Promise<TreeNode[]> {
  return requestJson(section);
}

export function fetchEntry(section: SectionId, key: string): Promise<EntryDetail> {
  return requestJson(`${section}/${encodeURIComponent(key)}`);
}

export function fetchSearchIndex(): Promise<SearchEntry[]> {
  return requestJson("search");
}

/** Creates a new entry when `key` is null, otherwise updates the existing one. */
export function saveEntry(section: SectionId, key: string | null, body: FormData): Promise<EntryDetail> {
  return key === null
    ? requestJson(section, { method: "POST", body })
    : requestJson(`${section}/${encodeURIComponent(key)}`, { method: "PUT", body });
}

export async function deleteEntry(section: SectionId, key: string): Promise<void> {
  await request(`${section}/${encodeURIComponent(key)}`, { method: "DELETE" });
}

export function moveEntry(section: SectionId, key: string, direction: "up" | "down"): Promise<EntryDetail> {
  return requestJson(`${section}/${encodeURIComponent(key)}/move`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ direction }),
  });
}
