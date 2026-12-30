import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { exportPages } from "../src/server/export-pages.ts";
import { createWiki, pngImage } from "./helpers.ts";

test("exportPages writes trees, entry details, images and the background", async (t) => {
  const wiki = await createWiki(t);
  await wiki.write("text/world/location/luxona/luxona.txt", "The world.\n");
  await wiki.write("img/world/location/luxona/luxona.png", await pngImage());
  await mkdir(path.join(wiki.root, "pages-client/assets"), { recursive: true });
  await writeFile(path.join(wiki.root, "pages-client/index.html"), "<html></html>\n");
  await writeFile(path.join(wiki.root, "pages-client/assets/wiki.js"), "export {}\n");

  const out = path.join(wiki.root, "pages");
  await exportPages(wiki.root, out);

  const tree = JSON.parse(await wiki.read("pages/api/location.json")) as { key: string }[];
  const detail = JSON.parse(await wiki.read("pages/api/location/luxona.json")) as { article: string; image: string };
  assert.equal(tree[0]?.key, "luxona");
  assert.equal(detail.article, "The world.");
  assert.match(detail.image, /^\/img\/world\/location\/luxona\/luxona\.png\?v=/);
  assert.equal(await readFile(path.join(out, "index.html"), "utf8"), "<html></html>\n");
  assert.ok(wiki.exists("pages/img/world/location/luxona/luxona.png"));
  assert.ok(wiki.exists("pages/background"));
  assert.ok(wiki.exists("pages/api/being/high-elf.json"));
  const search = JSON.parse(await wiki.read("pages/api/search.json")) as { key: string; article: string }[];
  assert.ok(search.some((entry) => entry.key === "luxona" && entry.article === "The world."));
});
