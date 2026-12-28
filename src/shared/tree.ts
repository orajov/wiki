import type { TreeNode } from "./types.ts";

export interface TreeEntry {
  node: TreeNode;
  /** From the root down to the direct parent. */
  ancestors: TreeNode[];
  /** The list that contains the node, including the node itself. */
  siblings: TreeNode[];
}

export function findEntry(tree: TreeNode[], key: string, ancestors: TreeNode[] = []): TreeEntry | null {
  for (const node of tree) {
    if (node.key === key) {
      return { node, ancestors, siblings: tree };
    }
    const found = findEntry(node.children, key, [...ancestors, node]);
    if (found) {
      return found;
    }
  }
  return null;
}

/** Keys from the root to the entry itself. They mirror the folder structure on disk. */
export function keyPath(entry: TreeEntry): string[] {
  return [...entry.ancestors.map((node) => node.key), entry.node.key];
}
