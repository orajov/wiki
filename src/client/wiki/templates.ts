import { SECTION_LIST, type SectionConfig, type SectionId } from "../../shared/sections.ts";
import type { TreeEntry } from "../../shared/tree.ts";
import type { EntryDetail, TreeNode } from "../../shared/types.ts";
import { homeLinkHtml } from "../lib/home-link.ts";
import { html, type SafeHtml } from "../lib/html.ts";
import { treeHtml } from "../lib/tree-view.ts";
import { entryHref } from "./router.ts";

interface MenuItem {
  label: string;
  href: string;
}

const homeLink = homeLinkHtml("#", "Home menu");

function menuPage(label: string, items: MenuItem[]): SafeHtml {
  return html`
    <div class="game-menu-screen">
      <div class="game-menu-frame">
        ${["tl", "tr", "bl", "br"].map(
          (corner) => html`<div class="game-menu-ornament game-menu-ornament--${corner}"></div>`,
        )}
        <nav class="game-menu-nav" aria-label="${label}">
          ${items.map((item) => html`<a class="game-menu-btn game-menu-btn--link" href="${item.href}">${item.label}</a>`)}
        </nav>
      </div>
    </div>
  `;
}

export function homePage(): SafeHtml {
  return menuPage("Main menu", [
    { label: "Explore", href: "#explore" },
    { label: "Edit", href: "#edit" },
  ]);
}

export function explorePage(): SafeHtml {
  return menuPage("Explore", [
    { label: "Lore", href: "#lore" },
    ...SECTION_LIST.map((section) => ({ label: section.title, href: `#${section.id}` })),
  ]);
}

export function editPage(): SafeHtml {
  return menuPage(
    "Edit",
    SECTION_LIST.map((section) => ({ label: section.title, href: section.adminPath })),
  );
}

export function lorePage(): SafeHtml {
  return html`
    <div class="menu-planet-home">${homeLink}</div>
    <main class="page-wrap lore-placeholder">
      <section class="article">
        <h1>Lore</h1>
        <div class="divider"></div>
        <p class="intro">Lore is not ready yet.</p>
      </section>
    </main>
  `;
}

export function messagePage(message: string): SafeHtml {
  return html`<div class="menu-planet-home">${homeLink}</div>
    <main class="page-wrap lore-placeholder"><p class="intro">${message}</p></main>`;
}

function sectionLayout(section: SectionConfig, tree: TreeNode[], content: SafeHtml): SafeHtml {
  return html`
    <div class="wiki-tree-layout">
      <aside class="wiki-tree-panel">
        <div class="wiki-tree-head">
          ${homeLink}
          <h2 class="wiki-tree-title">${section.title}</h2>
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
    html`<main class="being-menu-only"><p class="intro">Select a ${section.id}.</p></main>`,
  );
}

function infoRow(label: string, value: string | SafeHtml): SafeHtml {
  return html`<div class="info-row">
    <dt>${label}</dt>
    <dd>${value}</dd>
  </div>`;
}

/** Rows that follow from the position in the tree, before the custom info rows. */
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
  history: ({ node, ancestors }) => {
    const age = ancestors[0];
    if (age) {
      return [infoRow("Age", html`<a href="${entryHref("history", age.key)}">${age.name}</a>`)];
    }
    return [
      infoRow(
        "Level",
        html`<span class="located-static">${node.key === "timeline" ? "Overview" : "Age"}</span>`,
      ),
    ];
  },
};

/** Locations list what they contain; beings list group members; history ages list events. */
function footerFor(section: SectionConfig, { node, ancestors, siblings }: TreeEntry): { title: string; items: TreeNode[] } {
  if (section.id === "location") {
    return { title: section.levels[ancestors.length]?.childrenLabel ?? "", items: node.children };
  }
  if (section.id === "history") {
    if (ancestors.length > 0) {
      return { title: "Events", items: siblings };
    }
    if (node.children.length > 0) {
      return { title: "Events", items: node.children };
    }
    return { title: "History", items: siblings };
  }
  const parent = ancestors.at(-1);
  return parent ? { title: parent.name, items: siblings } : { title: node.name, items: node.children };
}

export function entryPage(section: SectionConfig, tree: TreeNode[], entry: TreeEntry, detail: EntryDetail): SafeHtml {
  const { name, key, article, image, info } = detail;
  const footer = footerFor(section, entry);
  const lines = (article || `${name} is loaded by key: ${key}`).split("\n");

  return sectionLayout(
    section,
    tree,
    html`<div class="wiki-tree-content">
      <main class="page-wrap">
        <section class="article">
          <h1>${name}</h1>
          <div class="divider"></div>
          <p class="intro">${lines.map((line, index) => html`${index > 0 && html`<br />`}${line}`)}</p>
        </section>

        <aside class="infobox" aria-label="${name}: information">
          <div class="infobox-title">${name}</div>
          <div class="infobox-image-placeholder">
            ${image ? html`<img class="infobox-image" src="${image}" alt="${name}" />` : "Image"}
          </div>
          <dl class="infobox-list">
            ${treeRows[section.id](entry)} ${info.map((row) => infoRow(row.label, row.value))}
          </dl>
        </aside>
      </main>

      ${
        footer.items.length > 0 &&
        html`<footer class="zone-footer">
          <div class="footer-level">${footer.title}</div>
          <nav id="footer-nav" aria-label="${footer.title}">
            ${footer.items.map(
              (item, index) =>
                html`${index > 0 && " · "}<a
                    class="${item.key === key && "active-link"}"
                    href="${entryHref(section.id, item.key)}"
                    >${item.name}</a
                  >`,
            )}
          </nav>
        </footer>`
      }
    </div>`,
  );
}
