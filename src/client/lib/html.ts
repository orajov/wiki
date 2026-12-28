/** Markup that is safe to insert because every dynamic value in it was escaped. */
export class SafeHtml {
  readonly value: string;

  constructor(value: string) {
    this.value = value;
  }
}

type HtmlValue = string | number | SafeHtml | null | undefined | false | readonly HtmlValue[];

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

function render(value: HtmlValue): string {
  if (value === null || value === undefined || value === false) {
    return "";
  }
  if (value instanceof SafeHtml) {
    return value.value;
  }
  if (typeof value === "object") {
    return value.map(render).join("");
  }
  return String(value).replace(/[&<>"']/g, (char) => ESCAPES[char] ?? char);
}

/** Template tag: escapes all values except nested `html` templates. */
export function html(strings: TemplateStringsArray, ...values: HtmlValue[]): SafeHtml {
  return new SafeHtml(strings.reduce((result, part, index) => result + render(values[index - 1]) + part));
}

export function setHtml(element: Element, content: SafeHtml): void {
  element.innerHTML = content.value;
}
