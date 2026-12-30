import type { SectionId } from "./sections.ts";
import type { TreeNode } from "./types.ts";

export interface EntryRef {
  section: SectionId;
  key: string;
  name: string;
}

export interface IndexedSection {
  id: SectionId;
  tree: readonly TreeNode[];
}

export interface EntryIndex {
  readonly refs: readonly EntryRef[];
}

function collect(nodes: readonly TreeNode[], section: SectionId, refs: EntryRef[]): void {
  for (const node of nodes) {
    refs.push({ section, key: node.key, name: node.name });
    collect(node.children, section, refs);
  }
}

export function buildEntryIndex(sections: readonly IndexedSection[]): EntryIndex {
  const refs: EntryRef[] = [];
  for (const section of sections) {
    collect(section.tree, section.id, refs);
  }
  return { refs };
}

function unique(matches: readonly EntryRef[]): EntryRef | null {
  return matches.length === 1 ? (matches[0] ?? null) : null;
}

/** Resolves a name or a key when it points to exactly one entry. */
export function resolveEntry(index: EntryIndex, target: string): EntryRef | null {
  const query = target.trim();
  if (query === "") {
    return null;
  }
  const lower = query.toLowerCase();
  const byName = index.refs.filter((ref) => ref.name.toLowerCase() === lower);
  if (byName.length > 0) {
    return unique(byName);
  }
  return unique(index.refs.filter((ref) => ref.key === lower));
}

/** Names that resolve to one entry, longest first so `High elf` wins over `Elf`. */
export function uniqueNames(index: EntryIndex): string[] {
  const names = new Set<string>();
  for (const ref of index.refs) {
    if (resolveEntry(index, ref.name)) {
      names.add(ref.name);
    }
  }
  return [...names].sort((left, right) => right.length - left.length || left.localeCompare(right));
}
