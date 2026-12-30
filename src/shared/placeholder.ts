/** Text shown, and often stored, for an entry whose article is not written yet. */
export function placeholderArticle(name: string, key: string): string {
  return `${name} is loaded by key: ${key}`;
}
