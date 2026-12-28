import { isSectionId, type SectionId } from "../../shared/sections.ts";

export type Route =
  | { page: "home" | "explore" | "edit" | "lore" }
  | { page: "entry"; section: SectionId; key: string | null };

export function parseRoute(hash: string): Route {
  const [first, key] = hash.replace(/^#/, "").split("/").filter(Boolean);
  if (isSectionId(first)) {
    return { page: "entry", section: first, key: key ?? null };
  }
  if (first === "explore" || first === "edit" || first === "lore") {
    return { page: first };
  }
  return { page: "home" };
}

export function entryHref(section: SectionId, key: string): string {
  return `#${section}/${key}`;
}
