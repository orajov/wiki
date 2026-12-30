import assert from "node:assert/strict";
import { test } from "node:test";
import { buildEntryIndex } from "../src/shared/entry-index.ts";
import type { TreeNode } from "../src/shared/types.ts";
import { linkInfoboxValue, parseWikiLinks, splitParagraphs } from "../src/shared/wiki-text.ts";

function node(name: string, key: string, children: TreeNode[] = []): TreeNode {
  return { name, key, info: [], children };
}

const index = buildEntryIndex([
  {
    id: "location",
    tree: [node("Luxona", "luxona", [node("Gamaj", "gamaj"), node("Deathlands", "deathlands")])],
  },
  {
    id: "being",
    tree: [node("Elf", "elf", [node("High elf", "high-elf")]), node("Orc", "orc")],
  },
  {
    id: "history",
    tree: [node("Age of Elves", "age-of-elves")],
  },
]);

test("splitParagraphs starts a new paragraph on a blank line", () => {
  assert.deepEqual(splitParagraphs("First line.\nStill first.\n\nSecond paragraph.\n"), [
    "First line.\nStill first.",
    "Second paragraph.",
  ]);
});

test("parseWikiLinks resolves names and keys", () => {
  assert.deepEqual(parseWikiLinks("See [[Gamaj]] and [[high-elf]].", index), [
    { text: "See ", target: null },
    { text: "Gamaj", target: { section: "location", key: "gamaj", name: "Gamaj" } },
    { text: " and ", target: null },
    { text: "high-elf", target: { section: "being", key: "high-elf", name: "High elf" } },
    { text: ".", target: null },
  ]);
  assert.deepEqual(parseWikiLinks("Unknown [[Nowhere]].", index), [{ text: "Unknown [[Nowhere]].", target: null }]);
});

test("linkInfoboxValue links names inside a longer value", () => {
  assert.deepEqual(linkInfoboxValue("Across Luxona", index), [
    { text: "Across ", target: null },
    { text: "Luxona", target: { section: "location", key: "luxona", name: "Luxona" } },
  ]);
  assert.deepEqual(linkInfoboxValue("Ends the Age of Elves", index), [
    { text: "Ends the ", target: null },
    { text: "Age of Elves", target: { section: "history", key: "age-of-elves", name: "Age of Elves" } },
  ]);
  assert.deepEqual(linkInfoboxValue("High elf scouts", index), [
    { text: "High elf", target: { section: "being", key: "high-elf", name: "High elf" } },
    { text: " scouts", target: null },
  ]);
  assert.deepEqual(linkInfoboxValue("Orcs", index), [{ text: "Orcs", target: null }]);
});
