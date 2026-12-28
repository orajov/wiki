import type { SectionConfig } from "../../shared/sections.ts";
import type { TreeNode } from "../../shared/types.ts";
import { html, type SafeHtml } from "./html.ts";

export function treeHtml(
  nodes: TreeNode[],
  section: SectionConfig,
  hrefFor: (key: string) => string,
  depth = 0,
): SafeHtml {
  if (nodes.length === 0) {
    return html`<p>No ${section.title.toLowerCase()} yet.</p>`;
  }
  const modifier =
    depth === 0 ? "tree-item--root" : depth === section.levels.length - 1 ? "tree-item--deepest" : "";

  return html`${nodes.map((node) => {
    const row = html`<span class="tree-toggle" aria-hidden="true"></span
      ><a class="tree-label" href="${hrefFor(node.key)}">${node.name}</a>`;
    if (node.children.length === 0) {
      return html`<div class="tree-item ${modifier}" data-key="${node.key}">${row}</div>`;
    }
    return html`<details class="tree-branch">
      <summary class="tree-item ${modifier}" data-key="${node.key}">${row}</summary>
      <div class="tree-children">${treeHtml(node.children, section, hrefFor, depth + 1)}</div>
    </details>`;
  })}`;
}

/** Highlights an entry and opens all branches above it. */
export function selectInTree(container: ParentNode, key: string | null): void {
  for (const item of container.querySelectorAll<HTMLElement>(".tree-item")) {
    const isSelected = item.dataset.key === key;
    item.classList.toggle("is-active", isSelected);
    if (isSelected) {
      let branch = item.closest("details");
      while (branch) {
        branch.open = true;
        branch = branch.parentElement?.closest("details") ?? null;
      }
    }
  }
}
