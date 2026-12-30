import { isSectionId, type SectionId } from "../../shared/sections.ts";

export type Route =
  | { page: "home" | "explore" | "edit" | "explore-world" | "edit-world" | "explore-lore" | "edit-lore" }
  | { page: "entry"; section: SectionId; key: string | null };

export function parseRoute(hash: string): Route {
  const [first, second] = hash.replace(/^#/, "").split("/").filter(Boolean);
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
