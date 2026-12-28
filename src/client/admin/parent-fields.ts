import type { SectionConfig } from "../../shared/sections.ts";
import type { TreeNode } from "../../shared/types.ts";
import { html, setHtml } from "../lib/html.ts";

/** Dependent selects that pick the parent, e.g. world → continent → region for a zone. */
export class ParentFields {
  readonly #container: HTMLElement;
  readonly #section: SectionConfig;
  #tree: TreeNode[] = [];
  #depth = 0;
  /** Preferred parents from the root; may be deeper than the selects shown right now. */
  #keys: string[] = [];

  constructor(container: HTMLElement, section: SectionConfig) {
    this.#container = container;
    this.#section = section;
    container.addEventListener("change", () => {
      const selected = this.#selectedKeys();
      this.#keys = [...selected, ...this.#keys.slice(selected.length)];
      this.#render();
    });
  }

  /** Key of the direct parent, or an empty string for the top level. */
  get parentKey(): string {
    return this.#selectedKeys().at(-1) ?? "";
  }

  /** `depth` is the level of the edited entry; `keys` preselects its parents from the root. */
  show(tree: TreeNode[], depth: number, keys?: string[]): void {
    this.#tree = tree;
    this.#depth = depth;
    this.#keys = keys ?? this.#keys;
    this.#render();
  }

  #selectedKeys(): string[] {
    return [...this.#container.querySelectorAll("select")].map((select) => select.value);
  }

  #render(): void {
    let options = this.#tree;
    const fields = this.#section.levels.slice(0, this.#depth).map((level, index) => {
      const selected = options.find((node) => node.key === this.#keys[index]) ?? options[0];
      const field = html`<label>
        ${level.id}
        <select required>
          ${options.map(
            (node) =>
              html`<option value="${node.key}" ${node === selected && html`selected`}>${node.name}</option>`,
          )}
        </select>
      </label>`;
      options = selected?.children ?? [];
      return field;
    });
    setHtml(this.#container, html`${fields}`);
  }
}
