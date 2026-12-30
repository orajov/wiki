import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { placeholderArticle } from "../shared/placeholder.ts";
import type { SectionConfig } from "../shared/sections.ts";
import { slugify } from "../shared/slug.ts";
import { findEntry, keyPath, type TreeEntry } from "../shared/tree.ts";
import type { EntryDetail, InfoRow, TreeNode } from "../shared/types.ts";
import { AppError, isMissingFile } from "./errors.ts";
import { FileTransaction, listDir, pruneEmptyDirs } from "./file-transaction.ts";
import { convertUpload } from "./image.ts";
import { parseTreeFile, serializeTreeFile, type TreeFile } from "./tree-file.ts";

export interface EntryInput {
  level: string;
  /** Key of the direct parent; ignored for the top level. */
  parentKey: string;
  /** The key, and with it all file names and URLs, always follows from the name. */
  name: string;
  article: string;
  info: InfoRow[];
  /** A new image, "remove" to delete the current one, or null to keep it. */
  image: Uint8Array | "remove" | null;
}

type ContentKind = "text" | "img";

const CONTENT_KINDS: readonly ContentKind[] = ["text", "img"];
/** New uploads are WebP; PNG stays supported for existing images. */
const IMAGE_EXTENSIONS = [".webp", ".png"] as const;
const GITKEEP = ".gitkeep";

/**
 * Reads and writes one section: its tree in data/{group}/{file} and the
 * articles and images in folders that mirror the tree.
 */
export class TreeStore {
  readonly #root: string;
  readonly #section: SectionConfig;
  readonly #jsonPath: string;
  #queue: Promise<unknown> = Promise.resolve();

  constructor(root: string, section: SectionConfig) {
    this.#root = root;
    this.#section = section;
    this.#jsonPath = path.join(root, "data", section.group, section.file);
  }

  async tree(): Promise<TreeNode[]> {
    return (await this.#load()).tree;
  }

  async detail(key: string): Promise<EntryDetail> {
    const entry = this.#require(await this.tree(), key);
    const keys = keyPath(entry);
    const [article, image] = await Promise.all([this.#readArticle(keys), this.#imageUrl(keys)]);
    return {
      key: entry.node.key,
      name: entry.node.name,
      level: this.#section.levels[entry.ancestors.length]?.id ?? "",
      info: entry.node.info,
      article,
      image,
    };
  }

  /** Names, keys, and articles used by search. */
  async documents(): Promise<{ key: string; name: string; article: string }[]> {
    const documents: { key: string; name: string; article: string }[] = [];
    const walk = async (nodes: TreeNode[], ancestors: string[]): Promise<void> => {
      for (const node of nodes) {
        const keys = [...ancestors, node.key];
        documents.push({ key: node.key, name: node.name, article: await this.#readArticle(keys) });
        await walk(node.children, keys);
      }
    };
    await walk(await this.tree(), []);
    return documents;
  }

  create(input: EntryInput): Promise<EntryDetail> {
    return this.#exclusive(() => this.#save(null, input));
  }

  update(key: string, input: EntryInput): Promise<EntryDetail> {
    return this.#exclusive(() => this.#save(key, input));
  }

  reorder(key: string, direction: "up" | "down"): Promise<EntryDetail> {
    return this.#exclusive(async () => {
      const file = await this.#load();
      const entry = this.#require(file.tree, key);
      const index = entry.siblings.indexOf(entry.node);
      const swapWith = direction === "up" ? index - 1 : index + 1;
      if (swapWith >= 0 && swapWith < entry.siblings.length) {
        const other = entry.siblings[swapWith];
        if (other) {
          entry.siblings[swapWith] = entry.node;
          entry.siblings[index] = other;
          await this.#transaction(async (tx) => {
            await tx.replace(this.#jsonPath, serializeTreeFile(file, this.#section));
          });
        }
      }
      return this.detail(key);
    });
  }

  delete(key: string): Promise<void> {
    return this.#exclusive(async () => {
      const file = await this.#load();
      const entry = this.#require(file.tree, key);
      if (entry.node.children.length > 0) {
        throw new AppError(409, "Delete the child entries first.");
      }
      const keys = keyPath(entry);
      entry.siblings.splice(entry.siblings.indexOf(entry.node), 1);

      await this.#transaction(async (tx) => {
        await tx.remove(this.#file("text", keys, ".txt"));
        for (const extension of IMAGE_EXTENSIONS) {
          await tx.remove(this.#file("img", keys, extension));
        }
        await tx.replace(this.#jsonPath, serializeTreeFile(file, this.#section));
      });
      await this.#prune(keys);
    });
  }

  async #save(originalKey: string | null, input: EntryInput): Promise<EntryDetail> {
    const key = slugify(input.name);
    const file = await this.#load();
    const existing = originalKey === null ? null : this.#require(file.tree, originalKey);
    const parent = this.#validate(file.tree, existing, input, key);
    // Convert first: a broken upload must fail before anything on disk changes.
    const image = input.image instanceof Uint8Array ? await convertUpload(input.image) : input.image;

    const oldKeys = existing ? keyPath(existing) : null;
    const newKeys = [...(parent ? keyPath(parent) : []), key];
    const article =
      existing && input.article.trim() === placeholderArticle(existing.node.name, existing.node.key)
        ? placeholderArticle(input.name, key)
        : input.article;

    const node: TreeNode = existing?.node ?? { key, name: input.name, info: [], children: [] };
    node.key = key;
    node.name = input.name;
    node.info = [];
    const target = parent ? parent.node.children : file.tree;
    if (existing?.siblings !== target) {
      existing?.siblings.splice(existing.siblings.indexOf(node), 1);
      target.push(node);
    }

    await this.#transaction(async (tx) => {
      if (oldKeys && oldKeys.join("/") !== newKeys.join("/")) {
        for (const kind of CONTENT_KINDS) {
          await this.#relocate(tx, kind, oldKeys, newKeys);
        }
      }
      await this.#writeArticle(tx, newKeys, article);
      await this.#writeImage(tx, newKeys, image);
      await tx.replace(this.#jsonPath, serializeTreeFile(file, this.#section));
    });
    if (oldKeys) {
      await this.#prune(oldKeys);
    }
    return this.detail(key);
  }

  /** Returns the parent entry, or null for the top level. */
  #validate(tree: TreeNode[], existing: TreeEntry | null, input: EntryInput, key: string): TreeEntry | null {
    const depth = this.#section.levels.findIndex((level) => level.id === input.level);
    if (depth === -1) {
      throw new AppError(422, "Invalid level.");
    }
    if (existing && existing.ancestors.length !== depth) {
      throw new AppError(422, "The level of an existing entry cannot be changed.");
    }
    if (input.name === "") {
      throw new AppError(422, "Fill in the name.");
    }
    if (key === "") {
      throw new AppError(422, "The name must contain at least one letter a-z or a number.");
    }
    const sameKey = findEntry(tree, key);
    if (sameKey && sameKey.node !== existing?.node) {
      throw new AppError(409, `The name is too similar to "${sameKey.node.name}": both have the key "${key}".`);
    }
    if (input.info.some((row) => row.label === "" || row.value === "")) {
      throw new AppError(422, "Each info row must have both a label and a value.");
    }
    if (depth === 0) {
      return null;
    }
    const parent = findEntry(tree, input.parentKey);
    if (!parent || parent.ancestors.length !== depth - 1) {
      throw new AppError(422, `Select a valid ${this.#section.levels[depth - 1]?.id ?? "parent"}.`);
    }
    return parent;
  }

  /** Moves a content folder, including children, and renames the files named after the key. */
  async #relocate(tx: FileTransaction, kind: ContentKind, oldKeys: string[], newKeys: string[]): Promise<void> {
    const from = this.#dir(kind, oldKeys);
    const to = this.#dir(kind, newKeys);
    if ((await listDir(from)) === null) {
      return;
    }
    const occupied = await listDir(to);
    if (occupied) {
      if (occupied.some((item) => item !== GITKEEP)) {
        throw new AppError(409, `The folder ${path.relative(this.#root, to)} already contains files.`);
      }
      await tx.remove(path.join(to, GITKEEP));
      await tx.removeEmptyDir(to);
    }
    await tx.move(from, to);

    const oldKey = oldKeys.at(-1);
    const newKey = newKeys.at(-1);
    if (oldKey === newKey) {
      return;
    }
    const files = (await listDir(to)) ?? [];
    for (const extension of kind === "text" ? [".txt"] : IMAGE_EXTENSIONS) {
      if (files.includes(`${oldKey}${extension}`)) {
        await tx.move(path.join(to, `${oldKey}${extension}`), path.join(to, `${newKey}${extension}`));
      }
    }
  }

  async #writeArticle(tx: FileTransaction, keys: string[], article: string): Promise<void> {
    const text = article.replaceAll("\r\n", "\n").trim();
    if (text === (await this.#readArticle(keys))) {
      return;
    }
    const file = this.#file("text", keys, ".txt");
    if (text === "") {
      await tx.remove(file);
      return;
    }
    await tx.write(file, `${text}\n`);
    await tx.remove(path.join(path.dirname(file), GITKEEP));
  }

  async #writeImage(tx: FileTransaction, keys: string[], image: Uint8Array | "remove" | null): Promise<void> {
    if (image === null) {
      return;
    }
    for (const extension of IMAGE_EXTENSIONS) {
      await tx.remove(this.#file("img", keys, extension));
    }
    if (image !== "remove") {
      const file = this.#file("img", keys, ".webp");
      await tx.write(file, image);
      await tx.remove(path.join(path.dirname(file), GITKEEP));
    }
  }

  async #readArticle(keys: string[]): Promise<string> {
    try {
      const text = await readFile(this.#file("text", keys, ".txt"), "utf8");
      return text.replaceAll("\r\n", "\n").trim();
    } catch (error) {
      if (isMissingFile(error)) {
        return "";
      }
      throw error;
    }
  }

  async #imageUrl(keys: string[]): Promise<string | null> {
    for (const extension of IMAGE_EXTENSIONS) {
      const file = this.#file("img", keys, extension);
      try {
        const { mtimeMs } = await stat(file);
        // The version makes the browser load a replaced image instead of its cached copy.
        return `/${path.relative(this.#root, file).split(path.sep).join("/")}?v=${Math.trunc(mtimeMs)}`;
      } catch (error) {
        if (!isMissingFile(error)) {
          throw error;
        }
      }
    }
    return null;
  }

  async #prune(keys: string[]): Promise<void> {
    for (const kind of CONTENT_KINDS) {
      await pruneEmptyDirs(this.#dir(kind, keys), this.#dir(kind, []));
    }
  }

  async #load(): Promise<TreeFile> {
    return parseTreeFile(await readFile(this.#jsonPath, "utf8"), this.#section);
  }

  #require(tree: TreeNode[], key: string): TreeEntry {
    const entry = findEntry(tree, key);
    if (!entry) {
      throw new AppError(404, `No ${this.#section.id} exists with the key "${key}".`);
    }
    return entry;
  }

  #dir(kind: ContentKind, keys: string[]): string {
    return path.join(this.#root, kind, this.#section.group, this.#section.id, ...keys);
  }

  #file(kind: ContentKind, keys: string[], extension: string): string {
    return path.join(this.#dir(kind, keys), `${keys.at(-1)}${extension}`);
  }

  async #transaction(work: (tx: FileTransaction) => Promise<void>): Promise<void> {
    const tx = new FileTransaction();
    try {
      await work(tx);
    } catch (error) {
      await tx.rollback();
      throw error;
    }
  }

  /** Runs changes one after another, so two saves cannot overwrite each other. */
  #exclusive<T>(work: () => Promise<T>): Promise<T> {
    const result = this.#queue.then(work);
    this.#queue = result.catch(() => undefined);
    return result;
  }
}
