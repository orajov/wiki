import type { EntryIndex } from "../../shared/entry-index.ts";
import { placeholderArticle } from "../../shared/placeholder.ts";
import { searchEntries, type SearchEntry, type SearchHit } from "../../shared/search.ts";
import { LORE_SECTIONS, SECTIONS, WORLD_SECTIONS, type SectionConfig, type SectionId } from "../../shared/sections.ts";
import type { TreeEntry } from "../../shared/tree.ts";
import type { EntryDetail, TreeNode } from "../../shared/types.ts";
import { parseWikiLinks, splitParagraphs, type TextPart } from "../../shared/wiki-text.ts";
import { html, type SafeHtml } from "../lib/html.ts";
import { contentUrl, wikiStatic } from "../lib/paths.ts";
import { treeHtml } from "../lib/tree-view.ts";
import { entryHref } from "./router.ts";

interface MenuItem {
  label: string;
  href: string;
}

function menuPage(label: string, items: MenuItem[], backHref?: string): SafeHtml {
  return html`
    <div class="game-menu-screen">
      <div class="game-menu-frame">
        ${["tl", "tr", "bl", "br"].map(
          (corner) => html`<div class="game-menu-ornament game-menu-ornament--${corner}"></div>`,
        )}
        ${backHref ? html`<a class="game-menu-back" href="${backHref}" aria-label="Back">...</a>` : ""}
        <nav class="game-menu-nav" aria-label="${label}">
          ${items.map((item) => html`<a class="game-menu-btn game-menu-btn--link" href="${item.href}">${item.label}</a>`)}
        </nav>
      </div>
    </div>
  `;
}

export function homePage(): SafeHtml {
  const items = [{ label: "Explore", href: "#explore" }];
  if (!wikiStatic) {
    items.push({ label: "Edit", href: "#edit" });
  }
  return menuPage("Main menu", items);
}

export function explorePage(): SafeHtml {
  return menuPage(
    "Explore",
    [
      { label: "Lore", href: "#explore/lore" },
      { label: "World", href: "#explore/world" },
    ],
    "#",
  );
}

export function editPage(): SafeHtml {
  return menuPage(
    "Edit",
    [
      { label: "Lore", href: "#edit/lore" },
      { label: "World", href: "#edit/world" },
    ],
    "#",
  );
}

function sectionMenu(
  label: string,
  sections: readonly SectionConfig[],
  hrefFor: (section: SectionConfig) => string,
  backHref: string,
): SafeHtml {
  return menuPage(
    label,
    sections.map((section) => ({ label: section.title, href: hrefFor(section) })),
    backHref,
  );
}

export function exploreWorldPage(): SafeHtml {
  return sectionMenu("World", WORLD_SECTIONS, (section) => `#${section.id}`, "#explore");
}

export function editWorldPage(): SafeHtml {
  return sectionMenu("World", WORLD_SECTIONS, (section) => section.adminPath, "#edit");
}

export function exploreLorePage(): SafeHtml {
  return sectionMenu("Lore", LORE_SECTIONS, (section) => `#${section.id}`, "#explore");
}

export function editLorePage(): SafeHtml {
  return sectionMenu("Lore", LORE_SECTIONS, (section) => section.adminPath, "#edit");
}

export function messagePage(message: string): SafeHtml {
  return html`<main class="page-wrap lore-placeholder"><p class="intro">${message}</p></main>`;
}

export function searchResultsHtml(hits: SearchHit[], query: string): SafeHtml {
  if (query.trim() === "") {
    return html`<p class="intro">Type a name, key, or words from an article.</p>`;
  }
  if (hits.length === 0) {
    return html`<p class="intro">No entries match “${query.trim()}”.</p>`;
  }
  return html`<ul class="wiki-search-results">
    ${hits.map(
      (hit) => html`<li>
        <a class="wiki-search-hit" href="${entryHref(hit.section, hit.key)}">
          <span class="wiki-search-name">${hit.name}</span>
          <span class="wiki-search-meta">${SECTIONS[hit.section].title}</span>
          ${hit.snippet ? html`<span class="wiki-search-snippet">${hit.snippet}</span>` : ""}
        </a>
      </li>`,
    )}
  </ul>`;
}

export function searchPage(query: string, catalog: SearchEntry[]): SafeHtml {
  const hits = searchEntries(catalog, query);
  return html`
    <main class="wiki-search-page">
      <h1>Search</h1>
      <div class="divider"></div>
      <div class="wiki-search-output">${searchResultsHtml(hits, query)}</div>
    </main>
  `;
}

function sectionLayout(section: SectionConfig, tree: TreeNode[], content: SafeHtml): SafeHtml {
  return html`
    <div class="wiki-tree-layout">
      <aside class="wiki-tree-panel">
        <div class="wiki-tree-head">
          <h2 class="wiki-tree-title">${section.heading}</h2>
        </div>
        <div class="tree">${treeHtml(tree, section, (key) => entryHref(section.id, key))}</div>
      </aside>
      ${content}
    </div>
  `;
}

export function emptySectionPage(section: SectionConfig, tree: TreeNode[]): SafeHtml {
  return sectionLayout(
    section,
    tree,
    html`<main class="being-menu-only"><p class="intro">${section.selectPrompt}</p></main>`,
  );
}

function infoRow(label: string, value: string | SafeHtml): SafeHtml {
  return html`<div class="info-row">
    <dt>${label}</dt>
    <dd>${value}</dd>
  </div>`;
}

function linkedText(parts: TextPart[]): SafeHtml {
  return html`${parts.map((part) =>
    part.target
      ? html`<a href="${entryHref(part.target.section, part.target.key)}">${part.text}</a>`
      : part.text,
  )}`;
}

function articleHtml(article: string, index: EntryIndex): SafeHtml {
  const paragraphs = splitParagraphs(article);
  return html`${paragraphs.map((paragraph) => {
    const lines = paragraph.split("\n");
    return html`<p class="intro">${lines.map(
      (line, lineIndex) => html`${lineIndex > 0 && html`<br />`}${linkedText(parseWikiLinks(line, index))}`,
    )}</p>`;
  })}`;
}

/** Rows that follow from the position in the tree. */
const treeRows: Record<SectionId, (entry: TreeEntry) => SafeHtml[]> = {
  location: ({ ancestors }) => {
    const parent = ancestors.at(-1);
    return [
      infoRow(
        "Located",
        parent
          ? html`<a href="${entryHref("location", parent.key)}">${parent.name}</a>`
          : html`<span class="located-static">Universe</span>`,
      ),
    ];
  },
  being: ({ node, ancestors }) => {
    const link = (target: TreeNode, className = ""): SafeHtml =>
      html`<a class="${className}" href="${entryHref("being", target.key)}">${target.name}</a>`;
    const [category = node, race] = ancestors;
    const rows = [infoRow("Type", link(category))];
    if (race) {
      rows.push(infoRow("Race", link(race)));
    }
    if (ancestors.length === 1 && node.children.length > 0) {
      const subraces = node.children.map((subrace) => link(subrace, "subrace-stack-link"));
      rows.push(infoRow("Subraces", html`<div class="subrace-stack">${subraces}</div>`));
    }
    return rows;
  },
  knowledge: parentAndChildren("knowledge", "School", "Arts"),
  story: parentAndChildren("story", "Saga", "Stories"),
  history: ({ node, ancestors }) => {
    const link = (target: TreeNode, className = ""): SafeHtml =>
      html`<a class="${className}" href="${entryHref("history", target.key)}">${target.name}</a>`;
    const age = ancestors[0] ?? node;
    const rows = [infoRow("Age", link(age))];
    if (ancestors.length === 0 && node.children.length > 0) {
      const events = node.children.map((event) => link(event, "subrace-stack-link"));
      rows.push(infoRow("Events", html`<div class="subrace-stack">${events}</div>`));
    }
    return rows;
  },
  character: parentAndChildren("character", "Faction", "Characters"),
};

function parentAndChildren(
  section: SectionId,
  parentLabel: string,
  childrenLabel: string,
): (entry: TreeEntry) => SafeHtml[] {
  return ({ node, ancestors }) => {
    const link = (target: TreeNode, className = ""): SafeHtml =>
      html`<a class="${className}" href="${entryHref(section, target.key)}">${target.name}</a>`;
    const parent = ancestors[0] ?? node;
    const rows = [infoRow(parentLabel, link(parent))];
    if (ancestors.length === 0 && node.children.length > 0) {
      const children = node.children.map((child) => link(child, "subrace-stack-link"));
      rows.push(infoRow(childrenLabel, html`<div class="subrace-stack">${children}</div>`));
    }
    return rows;
  };
}

export function entryPage(
  section: SectionConfig,
  tree: TreeNode[],
  entry: TreeEntry,
  detail: EntryDetail,
  index: EntryIndex,
): SafeHtml {
  const { name, key, article, image } = detail;
  const text = article || placeholderArticle(name, key);

  return sectionLayout(
    section,
    tree,
    html`<div class="wiki-tree-content">
      <main class="page-wrap">
        <section class="article">
          <h1>${name}</h1>
          <div class="divider"></div>
          ${articleHtml(text, index)}
        </section>

        <aside class="infobox" aria-label="${name}: information">
          <div class="infobox-title">${name}</div>
          <div class="infobox-image-placeholder">
            ${image ? html`<img class="infobox-image" src="${contentUrl(image)}" alt="${name}" />` : "Image"}
          </div>
          <dl class="infobox-list">${treeRows[section.id](entry)}</dl>
        </aside>
      </main>
    </div>`,
  );
}
