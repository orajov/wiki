import type { InfoRow } from "../../shared/types.ts";
import { html, setHtml } from "../lib/html.ts";

export function addInfoRow(container: HTMLElement, { label, value }: InfoRow = { label: "", value: "" }): void {
  const row = document.createElement("div");
  row.className = "admin-info-row";
  setHtml(
    row,
    html`<input type="text" aria-label="label" placeholder="label" value="${label}" />
      <input type="text" aria-label="value" placeholder="value" value="${value}" />
      <button type="button">Remove</button>`,
  );
  row.querySelector("button")?.addEventListener("click", () => row.remove());
  container.append(row);
}

export function showInfoRows(container: HTMLElement, rows: InfoRow[]): void {
  container.replaceChildren();
  for (const row of rows) {
    addInfoRow(container, row);
  }
  if (rows.length === 0) {
    addInfoRow(container);
  }
}

export function readInfoRows(container: HTMLElement): InfoRow[] {
  return [...container.children].map((row) => {
    const [label, value] = row.querySelectorAll("input");
    return { label: label?.value ?? "", value: value?.value ?? "" };
  });
}
