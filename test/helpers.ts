import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { TestContext } from "node:test";
import sharp from "sharp";
import type { EntryInput } from "../src/server/tree-store.ts";

const LOCATIONS = [
  {
    name: "Luxona",
    key: "luxona",
    continent: [
      {
        name: "Gamaj",
        key: "gamaj",
        region: [
          { name: "North", key: "north", zone: [{ name: "Goldkeeper's Keep", key: "goldkeepers-keep" }] },
          { name: "South", key: "south" },
        ],
      },
      { name: "Nord", key: "nord" },
    ],
  },
];

const BEINGS = [
  {
    name: "Civilized",
    key: "civilized",
    race: [
      { name: "Elf", key: "elf", note: "hand-written", subraces: [{ name: "High elf", key: "high-elf" }] },
      { name: "Human", key: "human" },
    ],
  },
];

export interface Wiki {
  root: string;
  read(file: string): Promise<string>;
  write(file: string, data: string | Uint8Array): Promise<void>;
  exists(file: string): boolean;
}

/** Creates a small wiki in a temporary folder that is removed after the test. */
export async function createWiki(t: TestContext): Promise<Wiki> {
  const root = await mkdtemp(path.join(tmpdir(), "wiki-test-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const wiki: Wiki = {
    root,
    read: (file) => readFile(path.join(root, file), "utf8"),
    write: async (file, data) => {
      await mkdir(path.dirname(path.join(root, file)), { recursive: true });
      await writeFile(path.join(root, file), data);
    },
    exists: (file) => existsSync(path.join(root, file)),
  };
  await wiki.write("data/world/location.json", `${JSON.stringify(LOCATIONS, null, 4)}\n`);
  await wiki.write("data/world/being.json", `${JSON.stringify(BEINGS, null, 2)}\n`);
  await wiki.write("data/world/knowledge.json", "[]\n");
  await wiki.write("data/lore/story.json", "[]\n");
  await wiki.write("data/lore/history.json", "[]\n");
  await wiki.write("data/lore/characters.json", "[]\n");
  return wiki;
}

export function pngImage(width = 4, height = 4): Promise<Buffer> {
  return sharp({ create: { width, height, channels: 3, background: "#cfb67e" } }).png().toBuffer();
}

export function entryInput(values: Partial<EntryInput> & Pick<EntryInput, "level" | "name">): EntryInput {
  return { parentKey: "", article: "", info: [], image: null, ...values };
}
