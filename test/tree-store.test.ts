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
    entryInput({ level: "zone", parentKey: "north", name: "Goldkeeper's Keep" }),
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
    entryInput({ level: "race", parentKey: "civilized", name: "Fae", article: "Elf article" }),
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
    entryInput({ level: "zone", parentKey: "south", name: "Goldkeeper's Keep", article: "Keep" }),
  );

  const entry = findEntry(await store.tree(), "goldkeepers-keep");
  assert.deepEqual(entry && keyPath(entry), ["luxona", "gamaj", "south", "goldkeepers-keep"]);
  assert.equal(saved.article, "Keep");
  assert.ok(!wiki.exists(`text/${NORTH}/goldkeepers-keep`));
});

test("an article can be cleared", async (t) => {
  const wiki = await createWiki(t);
  const store = new TreeStore(wiki.root, SECTIONS.being);
  const human = { level: "race", parentKey: "civilized", name: "Human" };

  assert.equal((await store.update("human", entryInput({ ...human, article: "Hello" }))).article, "Hello");
  assert.equal((await store.update("human", entryInput(human))).article, "");
});

test("an upload is stored as a smaller WebP and replaces the PNG", async (t) => {
  const wiki = await createWiki(t);
  await wiki.write(`img/${ELF}/elf.png`, await pngImage());
  const store = new TreeStore(wiki.root, SECTIONS.being);
  const elf = { level: "race", parentKey: "civilized", name: "Elf" };

  const saved = await store.update("elf", entryInput({ ...elf, image: await pngImage(3200, 1600) }));

  assert.match(saved.image ?? "", /elf\.webp/);
  assert.ok(!wiki.exists(`img/${ELF}/elf.png`));
  const { format, width } = await sharp(path.join(wiki.root, `img/${ELF}/elf.webp`)).metadata();
  assert.deepEqual({ format, width }, { format: "webp", width: 1600 });

  assert.equal((await store.update("elf", entryInput({ ...elf, image: "remove" }))).image, null);
});

test("a stored placeholder follows the new name and key", async (t) => {
  const wiki = await createWiki(t);
  await wiki.write(`text/${ELF}/elf.txt`, "Elf is loaded by key: elf\n");
  const store = new TreeStore(wiki.root, SECTIONS.being);

  const article = (await store.detail("elf")).article;
  await store.update("elf", entryInput({ level: "race", parentKey: "civilized", name: "Fae", article }));

  assert.equal(await wiki.read("text/world/being/civilized/fae/fae.txt"), "Fae is loaded by key: fae\n");
});

test("fields unknown to the app survive a save", async (t) => {
  const wiki = await createWiki(t);
  const store = new TreeStore(wiki.root, SECTIONS.being);
  await store.update("elf", entryInput({ level: "race", parentKey: "civilized", name: "Elves" }));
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
  const race = { level: "race", parentKey: "civilized", name: "Orc" };

  await assert.rejects(store.create(entryInput({ ...race, name: "ELF!" })), { status: 409 });
  await assert.rejects(store.create(entryInput({ ...race, name: "../.." })), { status: 422 });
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
    store.update("elf", entryInput({ level: "race", parentKey: "civilized", name: "Fae", article: "New" })),
    { code: "EACCES" },
  );
  await chmod(dataDir, 0o755);

  assert.equal(await wiki.read("data/world/being.json"), before);
  assert.equal(await wiki.read(`text/${ELF}/elf.txt`), "Original\n");
  assert.ok(wiki.exists(`img/${ELF}/elf.png`));
  assert.ok(!wiki.exists("text/world/being/civilized/fae"));
});

test("a knowledge art is stored under its school", async (t) => {
  const wiki = await createWiki(t);
  const store = new TreeStore(wiki.root, SECTIONS.knowledge);
  await store.create(entryInput({ level: "school", name: "Magic" }));
  await store.create(entryInput({ level: "art", parentKey: "magic", name: "Fire", article: "Fire magic." }));
  assert.match(await wiki.read("data/world/knowledge.json"), /"fire"/);
  assert.equal(await wiki.read("text/world/knowledge/magic/fire/fire.txt"), "Fire magic.\n");
});

test("a lore character is stored under its faction", async (t) => {
  const wiki = await createWiki(t);
  const store = new TreeStore(wiki.root, SECTIONS.character);
  await store.create(entryInput({ level: "faction", name: "Rangers" }));
  await store.create(entryInput({ level: "character", parentKey: "rangers", name: "Aragorn", article: "Ranger." }));
  assert.match(await wiki.read("data/lore/characters.json"), /"aragorn"/);
  assert.equal(await wiki.read("text/lore/character/rangers/aragorn/aragorn.txt"), "Ranger.\n");
});

test("a lore story is stored under its saga", async (t) => {
  const wiki = await createWiki(t);
  const store = new TreeStore(wiki.root, SECTIONS.story);
  await store.create(entryInput({ level: "saga", name: "The Northern Cycle" }));
  await store.create(
    entryInput({
      level: "story",
      parentKey: "the-northern-cycle",
      name: "The Harbor Pact",
      article: "A pact.",
    }),
  );
  assert.match(await wiki.read("data/lore/story.json"), /"the-harbor-pact"/);
  assert.equal(
    await wiki.read("text/lore/story/the-northern-cycle/the-harbor-pact/the-harbor-pact.txt"),
    "A pact.\n",
  );
});

test("reordering swaps siblings and keeps their content paths", async (t) => {
  const wiki = await createWiki(t);
  await wiki.write(`text/${ELF}/elf.txt`, "Elf article\n");
  const store = new TreeStore(wiki.root, SECTIONS.being);

  await store.reorder("human", "up");
  const civilized = findEntry(await store.tree(), "civilized");
  assert.deepEqual(
    civilized?.node.children.map((node) => node.key),
    ["human", "elf"],
  );
  assert.equal(await wiki.read(`text/${ELF}/elf.txt`), "Elf article\n");

  await store.reorder("human", "up");
  assert.deepEqual(
    findEntry(await store.tree(), "civilized")?.node.children.map((node) => node.key),
    ["human", "elf"],
  );
});

test("parallel saves do not overwrite each other", async (t) => {
  const wiki = await createWiki(t);
  const store = new TreeStore(wiki.root, SECTIONS.being);
  const keys = ["orc", "troll", "gnome", "ogre"];
  await Promise.all(
    keys.map((key) => store.create(entryInput({ level: "race", parentKey: "civilized", name: key }))),
  );
  const tree = await store.tree();
  assert.ok(keys.every((key) => findEntry(tree, key)));
});
