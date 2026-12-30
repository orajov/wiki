import assert from "node:assert/strict";
import { test } from "node:test";
import { buildEntryIndex, resolveEntry } from "../src/shared/entry-index.ts";
import type { TreeNode } from "../src/shared/types.ts";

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
    tree: [node("Elf", "elf", [node("High elf", "high-elf")])],
  },
  {
    id: "history",
    tree: [node("Age of Elves", "age-of-elves")],
  },
]);

test("resolveEntry finds a unique name or key", () => {
  assert.equal(resolveEntry(index, "Gamaj")?.key, "gamaj");
  assert.equal(resolveEntry(index, "gamaj")?.section, "location");
  assert.equal(resolveEntry(index, "high-elf")?.name, "High elf");
  assert.equal(resolveEntry(index, "High elf")?.section, "being");
});

test("resolveEntry ignores unknown and ambiguous targets", () => {
  const ambiguous = buildEntryIndex([
    { id: "location", tree: [node("North", "north")] },
    { id: "story", tree: [node("North", "the-north")] },
  ]);
  assert.equal(resolveEntry(index, "Missing"), null);
  assert.equal(resolveEntry(ambiguous, "North"), null);
});
