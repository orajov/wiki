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
  assert.equal(await (await send("/admin/history")).text(), "page:admin");
  assert.equal((await send("/api/being")).status, 200);
  assert.equal((await send("/api/history")).status, 200);
  assert.equal((await send("/api/being/missing")).status, 404);
  assert.equal((await send("/api/unknown")).status, 404);
});

test("history ages and events can be created and reordered", async (t) => {
  const { send, wiki } = await setup(t);
  await wiki.write(
    "data/world/history.json",
    `${JSON.stringify([{ name: "Age A", key: "age-a" }, { name: "Age B", key: "age-b" }], null, 2)}\n`,
  );

  const created = await send("/api/history", {
    method: "POST",
    headers: { origin: BASE },
    body: (() => {
      const body = new FormData();
      body.set("level", "event");
      body.set("parentKey", "age-a");
      body.set("key", "first-event");
      body.set("name", "First event");
      body.set("article", "It happened.");
      body.set("info", JSON.stringify([{ label: "Year", value: "TODO" }]));
      return body;
    })(),
  });
  assert.equal(created.status, 201);
  const detail = (await created.json()) as { level: string; key: string };
  assert.equal(detail.level, "event");
  assert.equal(detail.key, "first-event");

  const second = await send("/api/history", {
    method: "POST",
    headers: { origin: BASE },
    body: (() => {
      const body = new FormData();
      body.set("level", "event");
      body.set("parentKey", "age-a");
      body.set("key", "second-event");
      body.set("name", "Second event");
      body.set("article", "");
      body.set("info", "[]");
      return body;
    })(),
  });
  assert.equal(second.status, 201);

  const reordered = await send("/api/history/second-event/reorder", {
    method: "POST",
    headers: { origin: BASE, "content-type": "application/json" },
    body: JSON.stringify({ direction: "up" }),
  });
  assert.equal(reordered.status, 200);

  const tree = (await (await send("/api/history")).json()) as Array<{ key: string; children: Array<{ key: string }> }>;
  assert.deepEqual(
    tree.find((node) => node.key === "age-a")?.children.map((node) => node.key),
    ["second-event", "first-event"],
  );
});

test("a form with an image creates an entry", async (t) => {
  const { send } = await setup(t);
  const body = new FormData();
  body.set("level", "race");
  body.set("parentKey", "civilized");
  body.set("key", "orc");
  body.set("name", "Orc");
  body.set("article", "Strong.");
  body.set("info", JSON.stringify([{ label: "Homeland", value: "Gamaj" }, { label: "", value: "" }]));
  body.set("image", new File([new Uint8Array(await pngImage())], "orc.png", { type: "image/png" }));

  const created = await send("/api/being", { method: "POST", body, headers: { origin: BASE } });
  assert.equal(created.status, 201);
  const detail = (await created.json()) as { image: string; info: unknown };
  assert.deepEqual(detail.info, [{ label: "Homeland", value: "Gamaj" }]);

  const image = await send(detail.image);
  assert.equal(image.status, 200);
  assert.equal(image.headers.get("content-type"), "image/webp");
  assert.match(image.headers.get("cache-control") ?? "", /immutable/);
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
