import { serveStatic } from "@hono/node-server/serve-static";
import { Hono, type Context, type MiddlewareHandler } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { SearchEntry } from "../shared/search.ts";
import { SECTION_LIST, isSectionId } from "../shared/sections.ts";
import type { ApiError, InfoRow } from "../shared/types.ts";
import { AppError } from "./errors.ts";
import { MAX_UPLOAD_BYTES } from "./image.ts";
import { TreeStore, type EntryInput } from "./tree-store.ts";

export type PageName = "wiki" | "admin";

export interface AppOptions {
  /** Folder with data/, text/ and img/. */
  root: string;
  renderPage: (page: PageName) => Promise<string>;
  /** Folder with the built client; not used in development. */
  assetsRoot?: string;
}

const LOCAL_HOST = /^(localhost|127\.0\.0\.1)(:\d+)?$/;

/** Rejects requests from other machines and from other websites open in the browser. */
const localOnly: MiddlewareHandler = async (c, next) => {
  const host = c.req.header("host") ?? "";
  if (!LOCAL_HOST.test(host)) {
    throw new AppError(403, "The wiki is available only on localhost.");
  }
  const origin = c.req.header("origin");
  const isRead = c.req.method === "GET" || c.req.method === "HEAD";
  if (!isRead && origin !== undefined && origin !== `http://${host}`) {
    throw new AppError(403, "Changes from other websites are not allowed.");
  }
  await next();
};

function parseInfo(raw: string): InfoRow[] {
  let rows: unknown;
  try {
    rows = JSON.parse(raw || "[]");
  } catch {
    throw new AppError(422, "Info is not valid JSON.");
  }
  if (!Array.isArray(rows)) {
    throw new AppError(422, "Info must be a list of rows.");
  }
  return rows
    .map((row: Partial<Record<keyof InfoRow, unknown>> | null) => ({
      label: String(row?.label ?? "").trim(),
      value: String(row?.value ?? "").trim(),
    }))
    .filter((row) => row.label !== "" || row.value !== "");
}

async function readInput(c: Context): Promise<EntryInput> {
  const body = await c.req.parseBody();
  const text = (field: string): string => {
    const value = body[field];
    return typeof value === "string" ? value : "";
  };
  const upload = body.image;
  let image: EntryInput["image"] = text("removeImage") === "1" ? "remove" : null;
  if (upload instanceof File && upload.size > 0) {
    image = new Uint8Array(await upload.arrayBuffer());
  }
  return {
    level: text("level"),
    parentKey: text("parentKey"),
    name: text("name").trim(),
    article: text("article"),
    info: parseInfo(text("info")),
    image,
  };
}

export function createApp({ root, renderPage, assetsRoot }: AppOptions): Hono {
  const stores = new Map(SECTION_LIST.map((section) => [section.id, new TreeStore(root, section)]));
  const storeFor = (id: string | undefined): TreeStore => {
    const store = isSectionId(id) ? stores.get(id) : undefined;
    if (!store) {
      throw new AppError(404, "Unknown section.");
    }
    return store;
  };

  const app = new Hono();
  app.use(localOnly);

  app.use("/api/*", async (c, next) => {
    await next();
    c.header("Cache-Control", "no-store");
  });
  app.use(
    "/api/*",
    bodyLimit({
      maxSize: MAX_UPLOAD_BYTES + 1024 * 1024,
      onError: () => {
        throw new AppError(413, "The image can be at most 8 MB.");
      },
    }),
  );
  app.get("/api/search", async (c) => {
    const entries: SearchEntry[] = [];
    for (const section of SECTION_LIST) {
      const store = stores.get(section.id);
      if (!store) {
        continue;
      }
      for (const document of await store.documents()) {
        entries.push({ section: section.id, ...document });
      }
    }
    return c.json(entries);
  });
  app.get("/api/:section", async (c) => c.json(await storeFor(c.req.param("section")).tree()));
  app.post("/api/:section", async (c) => c.json(await storeFor(c.req.param("section")).create(await readInput(c)), 201));
  app.get("/api/:section/:key", async (c) => c.json(await storeFor(c.req.param("section")).detail(c.req.param("key"))));
  app.post("/api/:section/:key/move", async (c) => {
    const body: unknown = await c.req.json().catch(() => null);
    const direction =
      body !== null && typeof body === "object" && "direction" in body ? body.direction : undefined;
    if (direction !== "up" && direction !== "down") {
      throw new AppError(422, "Direction must be up or down.");
    }
    return c.json(await storeFor(c.req.param("section")).reorder(c.req.param("key"), direction));
  });
  app.put("/api/:section/:key", async (c) => c.json(await storeFor(c.req.param("section")).update(c.req.param("key"), await readInput(c))));
  app.delete("/api/:section/:key", async (c) => {
    await storeFor(c.req.param("section")).delete(c.req.param("key"));
    return c.body(null, 204);
  });

  app.use("/img/*", async (c, next) => {
    await next();
    if (c.res.ok) {
      c.header("Cache-Control", c.req.query("v") ? "public, max-age=31536000, immutable" : "no-cache");
    }
  });
  app.use("/img/*", serveStatic({ root }));

  // The page background is the image of the first location, whatever its current file is.
  app.get("/background", async (c) => {
    const store = storeFor("location");
    const [first] = await store.tree();
    const image = first && (await store.detail(first.key)).image;
    if (!image) {
      return c.notFound();
    }
    c.header("Cache-Control", "no-cache");
    return c.redirect(image);
  });

  app.get("/", async (c) => c.html(await renderPage("wiki")));
  for (const { adminPath } of SECTION_LIST) {
    app.get(adminPath, async (c) => c.html(await renderPage("admin")));
    app.get(`${adminPath}/`, (c) => c.redirect(adminPath));
  }
  if (assetsRoot) {
    app.use("/assets/*", serveStatic({ root: assetsRoot }));
  }

  app.notFound((c) => c.json<ApiError>({ error: "Not found." }, 404));
  app.onError((error, c) => {
    if (error instanceof AppError) {
      return c.json<ApiError>({ error: error.message }, error.status);
    }
    console.error(error);
    return c.json<ApiError>({ error: "Unexpected server error. See the server log." }, 500);
  });
  return app;
}
