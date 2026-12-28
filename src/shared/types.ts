export interface InfoRow {
  label: string;
  value: string;
}

/** One entry of a section tree. Its level follows from its depth in the tree. */
export interface TreeNode {
  key: string;
  name: string;
  info: InfoRow[];
  children: TreeNode[];
  /** Fields from the JSON file this app does not know; they are kept on save. */
  extra?: Record<string, unknown>;
}

export interface EntryDetail {
  key: string;
  name: string;
  level: string;
  info: InfoRow[];
  article: string;
  /** URL of the image, or null when the entry has none. */
  image: string | null;
}

export interface ApiError {
  error: string;
}
