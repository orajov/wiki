import { isSectionId, type SectionId } from "../../shared/sections.ts";

export type Route =
  | { page: "home" | "explore" | "edit" | "explore-world" | "edit-world" | "explore-lore" | "edit-lore" }
  | { page: "search"; query: string }
  | { page: "entry"; section: SectionId; key: string | null };

export function parseRoute(hash: string): Route {
  const raw = hash.replace(/^#/, "");
  if (raw === "search" || raw.startsWith("search/")) {
    const encoded = raw === "search" ? "" : raw.slice("search/".length);
    try {
      return { page: "search", query: decodeURIComponent(encoded) };
    } catch {
      return { page: "search", query: encoded };
    }
  }
  const [first, second] = raw.split("/").filter(Boolean);
  if (isSectionId(first)) {
    return { page: "entry", section: first, key: second ?? null };
  }
  if (first === "explore") {
    if (second === "world") {
      return { page: "explore-world" };
    }
    if (second === "lore") {
      return { page: "explore-lore" };
    }
    return { page: "explore" };
  }
  if (first === "edit") {
    if (second === "world") {
      return { page: "edit-world" };
    }
    if (second === "lore") {
      return { page: "edit-lore" };
    }
    return { page: "edit" };
  }
  if (first === "lore") {
    return { page: "explore-lore" };
  }
  return { page: "home" };
}

export function entryHref(section: SectionId, key: string): string {
  return `#${section}/${key}`;
}

export function searchHref(query = ""): string {
  const trimmed = query.trim();
  return trimmed === "" ? "#search" : `#search/${encodeURIComponent(trimmed)}`;
}
