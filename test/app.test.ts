import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { createApp } from "../src/server/app.ts";
import { createWiki, pngImage, type Wiki } from "./helpers.ts";

const BASE = "http://localhost:8080";

async function setup(t: TestContext): Promise<{ wiki: Wiki; send: (path: string, init?: RequestInit) => Promise<Response> }> {
  const wiki = await createWiki(t);
  const app = createApp({ root: wiki.root, renderPage: (page) => Promise.resolve(`page:${page}`) });
  return {
    wiki,
    send: async (path, init = {}) => {
      const headers = new Headers(init.headers);
      if (!headers.has("host")) headers.set("host", "localhost:8080");
      return app.request(`${BASE}${path}`, { ...init, headers });
    },
  };
}

test("pages and API answer on their URLs", async (t) => {
  const { send } = await setup(t);
  assert.equal(await (await send("/")).text(), "page:wiki");
  assert.equal(await (await send("/admin")).text(), "page:admin");
  assert.equal(await (await send("/admin/locations")).text(), "page:admin");
  assert.equal(await (await send("/admin/knowledge")).text(), "page:admin");
  assert.equal(await (await send("/admin/story")).text(), "page:admin");
  assert.equal(await (await send("/admin/history")).text(), "page:admin");
  assert.equal(await (await send("/admin/characters")).text(), "page:admin");
  assert.equal((await send("/api/being")).status, 200);
  const search = (await (await send("/api/search")).json()) as { key: string; article: string }[];
  assert.ok(search.some((entry) => entry.key === "luxona"));
  assert.ok(search.some((entry) => entry.key === "high-elf"));
  assert.equal((await send("/api/knowledge")).status, 200);
  assert.equal((await send("/api/story")).status, 200);
  assert.equal((await send("/api/history")).status, 200);
  assert.equal((await send("/api/character")).status, 200);
  assert.equal((await send("/api/being/missing")).status, 404);
  assert.equal((await send("/api/unknown")).status, 404);
});

test("a form with an image creates an entry", async (t) => {
  const { send } = await setup(t);
  const body = new FormData();
  body.set("level", "race");
  body.set("parentKey", "civilized");
  body.set("name", "Orc");
  body.set("article", "Strong.");
  body.set("image", new File([new Uint8Array(await pngImage())], "orc.png", { type: "image/png" }));

  const created = await send("/api/being", { method: "POST", body, headers: { origin: BASE } });
  assert.equal(created.status, 201);
  const detail = (await created.json()) as { image: string };

  const image = await send(detail.image);
  assert.equal(image.status, 200);
  assert.equal(image.headers.get("content-type"), "image/webp");
  assert.match(image.headers.get("cache-control") ?? "", /immutable/);
});

test("the background follows the first location when it is renamed", async (t) => {
  const { send, wiki } = await setup(t);
  assert.equal((await send("/background")).status, 404);
  await wiki.write("img/world/location/luxona/luxona.png", await pngImage());
  assert.match((await send("/background")).headers.get("location") ?? "", /luxona\/luxona\.png/);

  const body = new FormData();
  body.set("level", "world");
  body.set("name", "New Luxona");
  assert.equal((await send("/api/location/luxona", { method: "PUT", body })).status, 200);
  const target = (await send("/background")).headers.get("location") ?? "";
  assert.match(target, /new-luxona\/new-luxona\.png/);
  assert.equal((await send(target)).status, 200);
});

test("an entry can be moved among its siblings", async (t) => {
  const { send } = await setup(t);
  const moved = await send("/api/being/human/move", {
    method: "POST",
    headers: { origin: BASE, "content-type": "application/json" },
    body: JSON.stringify({ direction: "up" }),
  });
  assert.equal(moved.status, 200);
  const tree = (await (await send("/api/being")).json()) as { key: string; children: { key: string }[] }[];
  assert.deepEqual(
    tree[0]?.children.map((node) => node.key),
    ["human", "elf"],
  );
});

test("other websites and other hosts are rejected", async (t) => {
  const { send, wiki } = await setup(t);
  const foreign = await send("/api/being/human", { method: "DELETE", headers: { origin: "https://evil.example" } });
  assert.equal(foreign.status, 403);
  assert.equal((await send("/api/being", { headers: { host: "evil.example" } })).status, 403);
  assert.match(await wiki.read("data/world/being.json"), /"human"/);
});

test("project files are not served", async (t) => {
  const { send, wiki } = await setup(t);
  await wiki.write(".git/config", "secret");
  for (const path of ["/.git/config", "/data/world/being.json", "/img/../.git/config", "/img/%2e%2e/.git/config"]) {
    assert.equal((await send(path)).status, 404, path);
  }
});
