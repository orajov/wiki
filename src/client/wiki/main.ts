import { buildEntryIndex, type EntryIndex } from "../../shared/entry-index.ts";
import { SECTIONS, SECTION_LIST, type SectionId } from "../../shared/sections.ts";
import { findEntry } from "../../shared/tree.ts";
import type { TreeNode } from "../../shared/types.ts";
import { fetchEntry, fetchTree } from "../lib/api.ts";
import { byId, errorMessage } from "../lib/dom.ts";
import { setHtml, type SafeHtml } from "../lib/html.ts";
import { applyBackground, wikiStatic } from "../lib/paths.ts";
import { selectInTree } from "../lib/tree-view.ts";
import { parseRoute, type Route } from "./router.ts";
import {
  editLorePage,
  editPage,
  editWorldPage,
  emptySectionPage,
  entryPage,
  exploreLorePage,
  explorePage,
  exploreWorldPage,
  homePage,
  messagePage,
} from "./templates.ts";

interface View {
  content: SafeHtml;
  selectedKey: string | null;
}

const root = byId("content", HTMLElement);
const trees = new Map<SectionId, Promise<TreeNode[]>>();

function loadTree(section: SectionId): Promise<TreeNode[]> {
  let tree = trees.get(section);
  if (!tree) {
    tree = fetchTree(section);
    // A failed request must not be remembered, so the next visit tries again.
    tree.catch(() => trees.delete(section));
    trees.set(section, tree);
  }
  return tree;
}

async function loadIndex(): Promise<EntryIndex> {
  const sections = await Promise.all(
    SECTION_LIST.map(async (section) => ({ id: section.id, tree: await loadTree(section.id) })),
  );
  return buildEntryIndex(sections);
}

async function entryView(sectionId: SectionId, key: string | null): Promise<View> {
  const section = SECTIONS[sectionId];
  const tree = await loadTree(sectionId);
  const fallbackKey = section.opensFirstEntry ? tree[0]?.key : undefined;
  const entry =
    (key ? findEntry(tree, key) : null) ?? (fallbackKey ? findEntry(tree, fallbackKey) : null);

  if (!entry) {
    const content = key ? messagePage(`Unknown ${sectionId}.`) : emptySectionPage(section, tree);
    return { content, selectedKey: null };
  }
  const [detail, index] = await Promise.all([fetchEntry(sectionId, entry.node.key), loadIndex()]);
  return { content: entryPage(section, tree, entry, detail, index), selectedKey: entry.node.key };
}

async function viewFor(route: Route): Promise<View> {
  switch (route.page) {
    case "home":
      return { content: homePage(), selectedKey: null };
    case "explore":
      return { content: explorePage(), selectedKey: null };
    case "edit":
      return { content: wikiStatic ? homePage() : editPage(), selectedKey: null };
    case "explore-world":
      return { content: exploreWorldPage(), selectedKey: null };
    case "edit-world":
      return { content: wikiStatic ? exploreWorldPage() : editWorldPage(), selectedKey: null };
    case "explore-lore":
      return { content: exploreLorePage(), selectedKey: null };
    case "edit-lore":
      return { content: wikiStatic ? exploreLorePage() : editLorePage(), selectedKey: null };
    case "entry":
      return entryView(route.section, route.key);
  }
}

let latestRender = 0;

async function render(): Promise<void> {
  const current = ++latestRender;
  let view: View;
  try {
    view = await viewFor(parseRoute(window.location.hash));
  } catch (error) {
    console.error(error);
    view = { content: messagePage(`Failed to load data. ${errorMessage(error)}`), selectedKey: null };
  }
  // The user may have opened another page while this one was loading.
  if (current === latestRender) {
    setHtml(root, view.content);
    selectInTree(root, view.selectedKey);
  }
}

applyBackground();
window.addEventListener("hashchange", () => void render());
void render();
