import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer, type RequestListener } from "node:http";
import path from "node:path";
import { getRequestListener } from "@hono/node-server";
import { createApp, type PageName } from "./app.ts";

const HOST = "127.0.0.1";
const port = Number(process.env.PORT ?? 8080);
const isDev = process.argv.includes("--dev");

const root = path.resolve(import.meta.dirname, "../..");
const dist = path.join(root, "dist");
const PAGE_FILES: Record<PageName, string> = { wiki: "index.html", admin: "admin/index.html" };

let listener: RequestListener = (_request, response) => {
  response.writeHead(503).end("Starting…");
};
const server = createServer((request, response) => listener(request, response));

if (isDev) {
  const { createServer: createVite } = await import("vite");
  const vite = await createVite({
    configFile: path.join(root, "vite.config.ts"),
    appType: "custom",
    server: { middlewareMode: true, ws: { server } },
  });
  const app = createApp({
    root,
    renderPage: async (page) => {
      const file = PAGE_FILES[page];
      return vite.transformIndexHtml(`/${file}`, await readFile(path.join(root, "src/client", file), "utf8"));
    },
  });
  const handle = getRequestListener(app.fetch);
  listener = (request, response) => vite.middlewares(request, response, () => void handle(request, response));
} else {
  if (!existsSync(path.join(dist, PAGE_FILES.wiki))) {
    console.error('The client is not built. Run "npm run build" first, or use "npm run dev".');
    process.exit(1);
  }
  const app = createApp({
    root,
    assetsRoot: dist,
    renderPage: (page) => readFile(path.join(dist, PAGE_FILES[page]), "utf8"),
  });
  const handle = getRequestListener(app.fetch);
  listener = (request, response) => void handle(request, response);
}

server.on("error", (error: NodeJS.ErrnoException) => {
  if (error.code === "EADDRINUSE") {
    console.error(`Port ${port} is already in use. Stop the other server, or set a different PORT.`);
  } else {
    console.error(error);
  }
  process.exit(1);
});
server.listen(port, HOST, () => {
  console.log(`Wiki:  http://${HOST}:${port}`);
  console.log(`Admin: http://${HOST}:${port}/admin`);
});
