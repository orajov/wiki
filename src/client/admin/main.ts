import { SECTIONS, SECTION_LIST } from "../../shared/sections.ts";
import { slugify } from "../../shared/slug.ts";
import { findEntry, keyPath } from "../../shared/tree.ts";
import type { TreeNode } from "../../shared/types.ts";
import { deleteEntry, fetchEntry, fetchTree, moveEntry, saveEntry } from "../lib/api.ts";
import { byId, errorMessage } from "../lib/dom.ts";
import { homeLinkHtml } from "../lib/home-link.ts";
import { html, setHtml } from "../lib/html.ts";
import { applyBackground } from "../lib/paths.ts";
import { selectInTree, treeHtml } from "../lib/tree-view.ts";
import { ParentFields } from "./parent-fields.ts";

const currentPath = window.location.pathname.replace(/\/$/, "");
const section = SECTION_LIST.find((item) => item.adminPath === currentPath) ?? SECTIONS.being;

const treeEl = byId("tree", HTMLElement);
const form = byId("entry-form", HTMLFormElement);
const formTitle = byId("form-title", HTMLElement);
const statusEl = byId("form-status", HTMLElement);
const levelEl = byId("level", HTMLSelectElement);
const nameEl = byId("name", HTMLInputElement);
const keyEl = byId("key", HTMLInputElement);
const articleEl = byId("article", HTMLTextAreaElement);
const imageEl = byId("image", HTMLInputElement);
const previewEl = byId("image-preview", HTMLElement);
const removeImageEl = byId("remove-image", HTMLInputElement);
const deleteBtn = byId("delete", HTMLButtonElement);
const moveUpBtn = byId("move-up", HTMLButtonElement);
const moveDownBtn = byId("move-down", HTMLButtonElement);
const parentFields = new ParentFields(byId("parent-fields", HTMLElement), section);

let tree: TreeNode[] = [];
/** Key of the entry being edited, or null while creating a new one. */
let editedKey: string | null = null;
let savedImage: string | null = null;
let latestOpen = 0;
let savedDraft = "";

function draftSnapshot(): string {
  return JSON.stringify({
    level: levelEl.value,
    parentKey: parentFields.parentKey,
    name: nameEl.value,
    article: articleEl.value,
    removeImage: removeImageEl.checked,
    file: imageEl.files?.[0]?.name ?? "",
  });
}

function rememberDraft(): void {
  savedDraft = draftSnapshot();
}

function isDirty(): boolean {
  return draftSnapshot() !== savedDraft;
}

function confirmLeave(): boolean {
  return !isDirty() || window.confirm("Leave without saving?");
}

function wikiHref(): string {
  return editedKey ? `/#${section.id}/${editedKey}` : `/#${section.id}`;
}

function syncWikiLink(): void {
  byId("view-on-wiki", HTMLAnchorElement).href = wikiHref();
}

function setStatus(message: string, type: "ok" | "error" = "ok"): void {
  statusEl.hidden = message === "";
  statusEl.textContent = message;
  statusEl.className = `admin-status is-${type}`;
}

function reportError(error: unknown): void {
  setStatus(errorMessage(error), "error");
}

function levelDepth(): number {
  return section.levels.findIndex((level) => level.id === levelEl.value);
}

function syncKey(): void {
  keyEl.value = slugify(nameEl.value);
}

function showPreview(url: string | null): void {
  setHtml(previewEl, url ? html`<img src="${url}" alt="Image preview" />` : html`No image`);
}

function syncMoveButtons(key: string | null): void {
  const editing = key !== null;
  moveUpBtn.hidden = !editing;
  moveDownBtn.hidden = !editing;
  if (!editing) {
    return;
  }
  const entry = findEntry(tree, key);
  const index = entry ? entry.siblings.indexOf(entry.node) : -1;
  moveUpBtn.disabled = index <= 0;
  moveDownBtn.disabled = !entry || index === entry.siblings.length - 1;
}

/** Puts the form into its initial state for creating or editing. */
function resetForm(key: string | null, level: string): void {
  form.reset();
  editedKey = key;
  levelEl.value = level;
  levelEl.disabled = key !== null;
  deleteBtn.hidden = key === null;
  savedImage = null;
  showPreview(null);
  syncMoveButtons(key);
  setStatus("");
  syncWikiLink();
  rememberDraft();
}

function startNew(level: string): void {
  // Offer the entry that was open as the parent of the new one.
  const opened = editedKey === null ? null : findEntry(tree, editedKey);
  latestOpen++;
  resetForm(null, level);
  parentFields.show(tree, levelDepth(), opened ? keyPath(opened) : undefined);
  formTitle.textContent = `New ${level}`;
  selectInTree(treeEl, null);
  window.history.replaceState(null, "", window.location.pathname);
  rememberDraft();
}

async function openEntry(key: string): Promise<void> {
  const current = ++latestOpen;
  const detail = await fetchEntry(section.id, key);
  if (current !== latestOpen) {
    return;
  }
  const entry = findEntry(tree, key);
  resetForm(detail.key, detail.level);
  parentFields.show(tree, levelDepth(), entry ? keyPath(entry) : []);
  nameEl.value = detail.name;
  syncKey();
  articleEl.value = detail.article;
  syncMoveButtons(detail.key);
  savedImage = detail.image;
  showPreview(savedImage);
  formTitle.textContent = detail.name;
  selectInTree(treeEl, key);
  syncWikiLink();
  rememberDraft();
}

async function reloadTree(): Promise<void> {
  tree = await fetchTree(section.id);
  setHtml(treeEl, treeHtml(tree, section, (key) => `#${key}`));
}

async function openFromHash(): Promise<void> {
  const key = window.location.hash.slice(1);
  if (key) {
    await openEntry(key);
  }
}

async function save(): Promise<void> {
  const body = new FormData();
  body.set("level", levelEl.value);
  body.set("parentKey", parentFields.parentKey);
  body.set("name", nameEl.value);
  body.set("article", articleEl.value);
  body.set("info", "[]");
  body.set("removeImage", removeImageEl.checked ? "1" : "0");
  const file = imageEl.files?.[0];
  if (file) {
    body.set("image", file);
  }

  const saved = await saveEntry(section.id, editedKey, body);
  window.history.replaceState(null, "", `#${saved.key}`);
  await reloadTree();
  await openEntry(saved.key);
  setStatus("Saved.");
}

async function move(direction: "up" | "down"): Promise<void> {
  if (editedKey === null) {
    return;
  }
  await moveEntry(section.id, editedKey, direction);
  await reloadTree();
  await openEntry(editedKey);
  setStatus("Moved.");
}

async function remove(): Promise<void> {
  if (editedKey === null || !window.confirm(`Delete ${editedKey}?`)) {
    return;
  }
  await deleteEntry(section.id, editedKey);
  await reloadTree();
  startNew(levelEl.value);
  setStatus("Deleted.");
}

/** Runs a change with the buttons locked, so a double click cannot send it twice. */
async function runLocked(action: () => Promise<void>): Promise<void> {
  const buttons = form.querySelectorAll<HTMLButtonElement>(".admin-form-actions button");
  for (const button of buttons) button.disabled = true;
  try {
    await action();
  } catch (error) {
    reportError(error);
  } finally {
    for (const button of buttons) button.disabled = false;
    syncMoveButtons(editedKey);
  }
}

function renderShell(): void {
  const title = `${section.heading} - edit mode`;
  document.title = title;
  byId("admin-title", HTMLElement).textContent = title;
  setHtml(byId("home-link", HTMLElement), homeLinkHtml("/", "Back to wiki"));
  syncWikiLink();
  setHtml(
    byId("create-buttons", HTMLElement),
    html`${section.createButtons.map(
      (level) => html`<button type="button" class="create-btn" data-level="${level}">New ${level}</button>`,
    )}`,
  );
  setHtml(levelEl, html`${section.levels.map((level) => html`<option>${level.id}</option>`)}`);
}

function bindEvents(): void {
  for (const button of document.querySelectorAll<HTMLElement>("[data-level]")) {
    button.addEventListener("click", () => startNew(button.dataset.level ?? ""));
  }
  levelEl.addEventListener("change", () => {
    parentFields.show(tree, levelDepth());
    formTitle.textContent = `New ${levelEl.value}`;
  });
  nameEl.addEventListener("input", syncKey);
  imageEl.addEventListener("change", () => {
    const file = imageEl.files?.[0];
    showPreview(file ? URL.createObjectURL(file) : savedImage);
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    void runLocked(save);
  });
  deleteBtn.addEventListener("click", () => void runLocked(remove));
  moveUpBtn.addEventListener("click", () => void runLocked(() => move("up")));
  moveDownBtn.addEventListener("click", () => void runLocked(() => move("down")));
  window.addEventListener("hashchange", () => void openFromHash().catch(reportError));
  byId("view-on-wiki", HTMLAnchorElement).addEventListener("click", (event) => {
    if (!confirmLeave()) {
      event.preventDefault();
    }
  });
  byId("home-link", HTMLElement).querySelector("a")?.addEventListener("click", (event) => {
    if (!confirmLeave()) {
      event.preventDefault();
    }
  });
}

async function init(): Promise<void> {
  renderShell();
  bindEvents();
  try {
    await reloadTree();
  } catch (error) {
    treeEl.textContent = errorMessage(error);
    return;
  }
  const requestedKey = window.location.hash.slice(1);
  startNew(section.createButtons[0] ?? "");
  if (requestedKey) {
    window.history.replaceState(null, "", `#${requestedKey}`);
    await openEntry(requestedKey).catch(reportError);
  }
}

applyBackground();
void init();
