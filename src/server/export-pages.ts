import { cp, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { SearchEntry } from "../shared/search.ts";
import { SECTION_LIST } from "../shared/sections.ts";
import type { TreeNode } from "../shared/types.ts";
import { TreeStore } from "./tree-store.ts";

function entryKeys(nodes: readonly TreeNode[]): string[] {
  return nodes.flatMap((node) => [node.key, ...entryKeys(node.children)]);
}

async function writeJson(file: string, value: unknown): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(value)}\n`);
}

/** Writes a static Explore site: built client, API snapshots, images and the background. */
export async function exportPages(root: string, outDir: string, clientDir = path.join(root, "pages-client")): Promise<void> {
  await mkdir(outDir, { recursive: true });
  await cp(path.join(clientDir, "index.html"), path.join(outDir, "index.html"));
  await cp(path.join(clientDir, "assets"), path.join(outDir, "assets"), { recursive: true });
  await cp(path.join(root, "img"), path.join(outDir, "img"), { recursive: true });
  await writeFile(path.join(outDir, ".nojekyll"), "");

  let background: string | null = null;
  const search: SearchEntry[] = [];
  for (const section of SECTION_LIST) {
    const store = new TreeStore(root, section);
    const tree = await store.tree();
    await writeJson(path.join(outDir, "api", `${section.id}.json`), tree);
    for (const document of await store.documents()) {
      search.push({ section: section.id, ...document });
    }
    for (const key of entryKeys(tree)) {
      const detail = await store.detail(key);
      await writeJson(path.join(outDir, "api", section.id, `${key}.json`), detail);
      if (section.id === "location" && background === null && detail.image) {
        background = detail.image.split("?")[0] ?? null;
      }
    }
  }
  await writeJson(path.join(outDir, "api", "search.json"), search);

  if (background) {
    await cp(path.join(root, background.slice(1)), path.join(outDir, "background"));
  }
}

const entry = process.argv[1] ? pathToFileURL(path.resolve(process.argv[1])).href : "";
if (entry === import.meta.url) {
  const root = path.resolve(import.meta.dirname, "../..");
  await exportPages(root, path.join(root, "pages"));
}
