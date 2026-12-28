import path from "node:path";
import { defineConfig } from "vite";

const client = path.resolve(import.meta.dirname, "src/client");

export default defineConfig({
  root: client,
  publicDir: false,
  server: {
    // Only source code may be read through the dev server, never .git or data files.
    fs: { allow: [path.resolve(import.meta.dirname, "src"), path.resolve(import.meta.dirname, "node_modules")] },
  },
  build: {
    outDir: path.resolve(import.meta.dirname, "dist"),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        wiki: path.join(client, "index.html"),
        admin: path.join(client, "admin/index.html"),
      },
    },
  },
});
