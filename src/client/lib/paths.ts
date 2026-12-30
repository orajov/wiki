/** GitHub Pages serves the Explore wiki as a static site. */
export const wikiStatic = import.meta.env.VITE_WIKI_STATIC === "1";

/** Turns a root-absolute wiki path into a URL that works under the Pages base path. */
export function contentUrl(url: string): string {
  if (!url.startsWith("/")) {
    return url;
  }
  return `${import.meta.env.BASE_URL}${url.slice(1)}`;
}

export function applyBackground(): void {
  document.documentElement.style.setProperty("--page-background", `url("${contentUrl("/background")}")`);
}
