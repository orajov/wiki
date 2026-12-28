import { mkdir, readFile, readdir, rename, rm, rmdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { isMissingFile } from "./errors.ts";

async function readIfExists(file: string): Promise<Buffer | null> {
  try {
    return await readFile(file);
  } catch (error) {
    if (isMissingFile(error)) {
      return null;
    }
    throw error;
  }
}

/** Names inside a folder, or null when the folder does not exist. */
export async function listDir(dir: string): Promise<string[] | null> {
  try {
    return await readdir(dir);
  } catch (error) {
    if (isMissingFile(error)) {
      return null;
    }
    throw error;
  }
}

/** Removes empty folders from `dir` upwards; `stopAt` itself is always kept. */
export async function pruneEmptyDirs(dir: string, stopAt: string): Promise<void> {
  let current = dir;
  while (current.startsWith(stopAt + path.sep)) {
    const items = await listDir(current);
    if (items !== null && items.length > 0) {
      return;
    }
    if (items !== null) {
      await rmdir(current);
    }
    current = path.dirname(current);
  }
}

/** File changes that can be undone together when a later step fails. */
export class FileTransaction {
  readonly #undo: Array<() => Promise<unknown>> = [];

  async write(file: string, data: string | Uint8Array): Promise<void> {
    const previous = await readIfExists(file);
    await this.#ensureDir(path.dirname(file));
    this.#undo.push(() => (previous ? writeFile(file, previous) : rm(file, { force: true })));
    await writeFile(file, data);
  }

  async remove(file: string): Promise<void> {
    const previous = await readIfExists(file);
    if (previous) {
      this.#undo.push(() => writeFile(file, previous));
      await rm(file);
    }
  }

  async removeEmptyDir(dir: string): Promise<void> {
    await rmdir(dir);
    this.#undo.push(() => mkdir(dir));
  }

  async move(from: string, to: string): Promise<void> {
    await this.#ensureDir(path.dirname(to));
    await rename(from, to);
    this.#undo.push(() => rename(to, from));
  }

  /** Writes through a temporary file, so readers never see a half-written result. */
  async replace(file: string, data: string): Promise<void> {
    const temporary = `${file}.tmp`;
    try {
      await writeFile(temporary, data);
      await this.move(temporary, file);
    } catch (error) {
      await rm(temporary, { force: true });
      throw error;
    }
  }

  async rollback(): Promise<void> {
    for (const undo of this.#undo.splice(0).reverse()) {
      try {
        await undo();
      } catch (error) {
        console.error("Could not undo a file change:", error);
      }
    }
  }

  async #ensureDir(dir: string): Promise<void> {
    const firstCreated = await mkdir(dir, { recursive: true });
    if (firstCreated) {
      this.#undo.push(() => pruneEmptyDirs(dir, path.dirname(firstCreated)));
    }
  }
}
