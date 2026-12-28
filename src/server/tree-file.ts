import type { SectionConfig } from "../shared/sections.ts";
import { isValidKey } from "../shared/slug.ts";
import type { InfoRow, TreeNode } from "../shared/types.ts";

export interface TreeFile {
  tree: TreeNode[];
  /** Indentation of the source file, reused on save to keep git diffs small. */
  indent: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseInfo(value: unknown, where: string): InfoRow[] {
  if (value === undefined) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw new Error(`${where}: "info" must be an array.`);
  }
  return value.map((row: unknown) => {
    if (!isRecord(row) || typeof row.label !== "string" || typeof row.value !== "string") {
      throw new Error(`${where}: each info row needs a text label and value.`);
    }
    return { label: row.label, value: row.value };
  });
}

function parseNodes(value: unknown, section: SectionConfig, depth: number, where: string, seen: Set<string>): TreeNode[] {
  if (!Array.isArray(value)) {
    throw new Error(`${where} must be an array.`);
  }
  return value.map((item: unknown, index) => {
    const position = `${where}[${index}]`;
    if (!isRecord(item)) {
      throw new Error(`${position} must be an object.`);
    }
    const { name, key, info, ...extra } = item;
    if (typeof name !== "string" || typeof key !== "string" || !isValidKey(key)) {
      throw new Error(`${position} needs a name and a valid key.`);
    }
    if (seen.has(key)) {
      throw new Error(`${position}: key "${key}" is used more than once.`);
    }
    seen.add(key);

    const node: TreeNode = { key, name, info: parseInfo(info, position), children: [] };
    const childField = section.levels[depth]?.childField;
    if (childField) {
      node.children = parseNodes(extra[childField] ?? [], section, depth + 1, `${position}.${childField}`, seen);
      delete extra[childField];
    }
    if (Object.keys(extra).length > 0) {
      node.extra = extra;
    }
    return node;
  });
}

export function parseTreeFile(raw: string, section: SectionConfig): TreeFile {
  const tree = parseNodes(JSON.parse(raw), section, 0, `${section.id}.json`, new Set());
  const indent = /^\[\r?\n( +)/.exec(raw)?.[1]?.length ?? 2;
  return { tree, indent };
}

function serializeNodes(nodes: TreeNode[], section: SectionConfig, depth: number): unknown[] {
  const childField = section.levels[depth]?.childField;
  return nodes.map((node) => ({
    name: node.name,
    key: node.key,
    ...(node.info.length > 0 && { info: node.info }),
    ...node.extra,
    ...(childField && node.children.length > 0 && { [childField]: serializeNodes(node.children, section, depth + 1) }),
  }));
}

export function serializeTreeFile({ tree, indent }: TreeFile, section: SectionConfig): string {
  return `${JSON.stringify(serializeNodes(tree, section, 0), null, indent)}\n`;
}
