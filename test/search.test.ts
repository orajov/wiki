import assert from "node:assert/strict";
import { test } from "node:test";
import { articleSnippet, searchEntries, type SearchEntry } from "../src/shared/search.ts";

const catalog: SearchEntry[] = [
  {
    section: "location",
    key: "gamaj",
    name: "Gamaj",
    article: "Gamaj is the largest continent of [[Luxona]].",
  },
  {
    section: "being",
    key: "human",
    name: "Human",
    article: "[[Human]] settlers share Gamaj with elves.",
  },
  {
    section: "history",
    key: "age-of-elves",
    name: "Age of Elves",
    article: "The elves ruined a living land.",
  },
];

test("searchEntries finds names, keys, and articles", () => {
  assert.equal(searchEntries(catalog, "Gamaj")[0]?.key, "gamaj");
  assert.equal(searchEntries(catalog, "age-of-elves")[0]?.name, "Age of Elves");
  assert.equal(searchEntries(catalog, "living land")[0]?.key, "age-of-elves");
  assert.deepEqual(
    searchEntries(catalog, "gamaj").map((hit) => hit.key),
    ["gamaj", "human"],
  );
});

test("searchEntries ignores an empty query and ranks exact names first", () => {
  assert.deepEqual(searchEntries(catalog, "  "), []);
  assert.equal(searchEntries(catalog, "human")[0]?.key, "human");
});

test("articleSnippet flattens wiki links and keeps the match", () => {
  assert.equal(articleSnippet("Gamaj is the largest continent of [[Luxona]].", "Luxona"), "Gamaj is the largest continent of Luxona.");
  assert.match(articleSnippet("The elves ruined a living land.", "living"), /living land/);
});
