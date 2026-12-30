import assert from "node:assert/strict";
import { test } from "node:test";
import { isValidKey, slugify } from "../src/shared/slug.ts";

test("slugify handles accents, apostrophes and special letters", () => {
  assert.equal(slugify("Éowyn of Rohan"), "eowyn-of-rohan");
  assert.equal(slugify("Goldkeeper's Keep"), "goldkeepers-keep");
  assert.equal(slugify("Devil’s Pass"), "devils-pass");
  assert.equal(slugify("  Łódź & Straße  "), "lodz-strasse");
  assert.equal(slugify("!!!"), "");
});

test("isValidKey rejects anything that could leave the content folder", () => {
  assert.ok(isValidKey("high-elf"));
  for (const key of ["", "..", "../x", "a/b", "A", "-a", "a--b"]) {
    assert.ok(!isValidKey(key), key);
  }
});
