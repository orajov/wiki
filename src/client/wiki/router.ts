import { isSectionId, type SectionId } from "../../shared/sections.ts";

export type MenuBranch = "explore" | "edit";
export type MenuGroupPage = "lore" | "world";

export type Route =
  | { page: "home" }
  | { page: "explore" | "edit" }
  | { page: "group"; branch: MenuBranch; group: MenuGroupPage }
  | { page: "entry"; section: SectionId; key: string | null };

export function parseRoute(hash: string): Route {
  const [first, second] = hash.replace(/^#/, "").split("/").filter(Boolean);
  if (isSectionId(first)) {
    return { page: "entry", section: first, key: second ?? null };
  }
  if ((first === "explore" || first === "edit") && (second === "lore" || second === "world")) {
    return { page: "group", branch: first, group: second };
  }
  if (first === "explore" || first === "edit") {
    return { page: first };
  }
  return { page: "home" };
}

export function entryHref(section: SectionId, key: string): string {
  return `#${section}/${key}`;
}
