import assert from "node:assert/strict";
import { chmod } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import sharp from "sharp";
import { TreeStore } from "../src/server/tree-store.ts";
import { SECTIONS } from "../src/shared/sections.ts";
import { findEntry, keyPath } from "../src/shared/tree.ts";
import { createWiki, entryInput, pngImage } from "./helpers.ts";

const NORTH = "world/location/luxona/gamaj/north";
const ELF = "world/being/civilized/elf";

test("saving without changes keeps the key and the file byte for byte", async (t) => {
  const wiki = await createWiki(t);
  const before = await wiki.read("data/world/location.json");
  const store = new TreeStore(wiki.root, SECTIONS.location);

  const saved = await store.update(
    "goldkeepers-keep",
    entryInput({ level: "zone", parentKey: "north", key: "goldkeepers-keep", name: "Goldkeeper's Keep" }),
  );

  assert.equal(saved.key, "goldkeepers-keep");
  assert.equal(await wiki.read("data/world/location.json"), before);
});

test("renaming a being keeps its article, image and children", async (t) => {
  const wiki = await createWiki(t);
  await wiki.write(`text/${ELF}/elf.txt`, "Elf article\n");
  await wiki.write(`img/${ELF}/elf.png`, await pngImage());
  await wiki.write(`img/${ELF}/high-elf/high-elf.png`, await pngImage());
  const store = new TreeStore(wiki.root, SECTIONS.being);

  const saved = await store.update(
    "elf",
    entryInput({ level: "race", parentKey: "civilized", key: "fae", name: "Fae", article: "Elf article" }),
  );

  assert.equal(saved.article, "Elf article");
  assert.match(saved.image ?? "", /^\/img\/world\/being\/civilized\/fae\/fae\.png\?v=\d+$/);
  assert.match((await store.detail("high-elf")).image ?? "", /\/fae\/high-elf\/high-elf\.png/);
  assert.ok(!wiki.exists(`img/${ELF}`));
  assert.ok(!wiki.exists(`text/${ELF}`));
});

test("moving a zone changes its region and moves its content", async (t) => {
  const wiki = await createWiki(t);
  await wiki.write(`text/${NORTH}/goldkeepers-keep/goldkeepers-keep.txt`, "Keep\n");
  await wiki.write("text/world/location/luxona/gamaj/south/goldkeepers-keep/.gitkeep", "");
  const store = new TreeStore(wiki.root, SECTIONS.location);

  const saved = await store.update(
    "goldkeepers-keep",
    entryInput({ level: "zone", parentKey: "south", key: "goldkeepers-keep", name: "Keep", article: "Keep" }),
  );

  const entry = findEntry(await store.tree(), "goldkeepers-keep");
  assert.deepEqual(entry && keyPath(entry), ["luxona", "gamaj", "south", "goldkeepers-keep"]);
  assert.equal(saved.article, "Keep");
  assert.ok(!wiki.exists(`text/${NORTH}/goldkeepers-keep`));
});

test("an article can be cleared", async (t) => {
  const wiki = await createWiki(t);
  const store = new TreeStore(wiki.root, SECTIONS.being);
  const human = { level: "race", parentKey: "civilized", key: "human", name: "Human" };

  assert.equal((await store.update("human", entryInput({ ...human, article: "Hello" }))).article, "Hello");
  assert.equal((await store.update("human", entryInput(human))).article, "");
});

test("an upload is stored as a smaller WebP and replaces the PNG", async (t) => {
  const wiki = await createWiki(t);
  await wiki.write(`img/${ELF}/elf.png`, await pngImage());
  const store = new TreeStore(wiki.root, SECTIONS.being);
  const elf = { level: "race", parentKey: "civilized", key: "elf", name: "Elf" };

  const saved = await store.update("elf", entryInput({ ...elf, image: await pngImage(3200, 1600) }));

  assert.match(saved.image ?? "", /elf\.webp/);
  assert.ok(!wiki.exists(`img/${ELF}/elf.png`));
  const { format, width } = await sharp(path.join(wiki.root, `img/${ELF}/elf.webp`)).metadata();
  assert.deepEqual({ format, width }, { format: "webp", width: 1600 });

  assert.equal((await store.update("elf", entryInput({ ...elf, image: "remove" }))).image, null);
});

test("fields unknown to the app survive a save", async (t) => {
  const wiki = await createWiki(t);
  const store = new TreeStore(wiki.root, SECTIONS.being);
  await store.update("elf", entryInput({ level: "race", parentKey: "civilized", key: "elf", name: "Elves" }));
  assert.match(await wiki.read("data/world/being.json"), /"note": "hand-written"/);
});

test("delete removes the entry and its content, but never a parent", async (t) => {
  const wiki = await createWiki(t);
  await wiki.write(`text/${ELF}/high-elf/high-elf.txt`, "text\n");
  const store = new TreeStore(wiki.root, SECTIONS.being);

  await assert.rejects(store.delete("elf"), { status: 409 });
  await store.delete("high-elf");

  assert.equal(findEntry(await store.tree(), "high-elf"), null);
  assert.ok(!wiki.exists(`text/${ELF}/high-elf`));
});

test("invalid input is rejected", async (t) => {
  const wiki = await createWiki(t);
  const store = new TreeStore(wiki.root, SECTIONS.being);
  const race = { level: "race", parentKey: "civilized", key: "orc", name: "Orc" };

  await assert.rejects(store.create(entryInput({ ...race, key: "elf" })), { status: 409 });
  await assert.rejects(store.create(entryInput({ ...race, key: "../orc" })), { status: 422 });
  await assert.rejects(store.create(entryInput({ ...race, parentKey: "elf" })), { status: 422 });
  await assert.rejects(store.create(entryInput({ ...race, image: Buffer.from("not an image") })), { status: 422 });
  await assert.rejects(store.update("missing", entryInput(race)), { status: 404 });
});

test("a failed save puts all files back", async (t) => {
  const wiki = await createWiki(t);
  await wiki.write(`text/${ELF}/elf.txt`, "Original\n");
  await wiki.write(`img/${ELF}/elf.png`, await pngImage());
  const before = await wiki.read("data/world/being.json");
  const store = new TreeStore(wiki.root, SECTIONS.being);

  // The JSON file is written last; a read-only folder makes exactly that step fail.
  const dataDir = path.join(wiki.root, "data/world");
  await chmod(dataDir, 0o555);
  await assert.rejects(
    store.update("elf", entryInput({ level: "race", parentKey: "civilized", key: "fae", name: "Fae", article: "New" })),
    { code: "EACCES" },
  );
  await chmod(dataDir, 0o755);

  assert.equal(await wiki.read("data/world/being.json"), before);
  assert.equal(await wiki.read(`text/${ELF}/elf.txt`), "Original\n");
  assert.ok(wiki.exists(`img/${ELF}/elf.png`));
  assert.ok(!wiki.exists("text/world/being/civilized/fae"));
});

test("parallel saves do not overwrite each other", async (t) => {
  const wiki = await createWiki(t);
  const store = new TreeStore(wiki.root, SECTIONS.being);
  const keys = ["orc", "troll", "gnome", "ogre"];
  await Promise.all(
    keys.map((key) => store.create(entryInput({ level: "race", parentKey: "civilized", key, name: key }))),
  );
  const tree = await store.tree();
  assert.ok(keys.every((key) => findEntry(tree, key)));
});

test("reorder moves an entry among its siblings", async (t) => {
  const wiki = await createWiki(t);
  await wiki.write(
    "data/world/history.json",
    `${JSON.stringify(
      [
        { name: "Age A", key: "age-a", event: [{ name: "First", key: "first" }, { name: "Second", key: "second" }] },
        { name: "Age B", key: "age-b" },
      ],
      null,
      2,
    )}\n`,
  );
  const store = new TreeStore(wiki.root, SECTIONS.history);

  await store.reorder("second", "up");
  assert.deepEqual(
    (await store.tree())[0]?.children.map((node) => node.key),
    ["second", "first"],
  );

  await store.reorder("age-b", "up");
  assert.deepEqual(
    (await store.tree()).map((node) => node.key),
    ["age-b", "age-a"],
  );
});
