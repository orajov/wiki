export type SectionId = "location" | "being" | "knowledge" | "story" | "history" | "character";

export type SectionGroup = "world" | "lore";

export interface LevelConfig {
  id: string;
  /** Field in the JSON file that holds the children; null for the deepest level. */
  childField: string | null;
}

export interface SectionConfig {
  id: SectionId;
  /** Folder under data/, text/ and img/. */
  group: SectionGroup;
  /** JSON file in data/{group}/. Defaults to `{id}.json`. */
  file: string;
  /** Plural, used in menus. */
  title: string;
  /** Singular, used as the page heading. */
  heading: string;
  /** Shown when the section tree is open without a selected entry. */
  selectPrompt: string;
  adminPath: string;
  /** Ordered from the root of the tree to its leaves. */
  levels: readonly LevelConfig[];
  /** Levels with their own "New …" button in the admin. */
  createButtons: readonly string[];
  hasInfo: boolean;
  /** Show the first root entry when the URL has no key, or an unknown one. */
  opensFirstEntry: boolean;
}

function section(config: Omit<SectionConfig, "file"> & { file?: string }): SectionConfig {
  return { ...config, file: config.file ?? `${config.id}.json` };
}

/** Everything that differs between sections. Storage, API and admin are generic. */
export const SECTIONS: Record<SectionId, SectionConfig> = {
  being: section({
    id: "being",
    group: "world",
    title: "Beings",
    heading: "Being",
    selectPrompt: "Select a being.",
    adminPath: "/admin",
    levels: [
      { id: "category", childField: "race" },
      { id: "race", childField: "subraces" },
      { id: "subrace", childField: null },
    ],
    createButtons: ["category", "race"],
    hasInfo: true,
    opensFirstEntry: false,
  }),
  location: section({
    id: "location",
    group: "world",
    title: "Locations",
    heading: "Location",
    selectPrompt: "Select a location.",
    adminPath: "/admin/locations",
    levels: [
      { id: "world", childField: "continent" },
      { id: "continent", childField: "region" },
      { id: "region", childField: "zone" },
      { id: "zone", childField: null },
    ],
    createButtons: ["continent", "region", "zone"],
    hasInfo: false,
    opensFirstEntry: true,
  }),
  knowledge: section({
    id: "knowledge",
    group: "world",
    title: "Knowledge",
    heading: "Knowledge",
    selectPrompt: "Select an art.",
    adminPath: "/admin/knowledge",
    levels: [
      { id: "school", childField: "art" },
      { id: "art", childField: null },
    ],
    createButtons: ["school", "art"],
    hasInfo: true,
    opensFirstEntry: false,
  }),
  story: section({
    id: "story",
    group: "lore",
    title: "Story",
    heading: "Story",
    selectPrompt: "Select a story.",
    adminPath: "/admin/story",
    levels: [
      { id: "saga", childField: "story" },
      { id: "story", childField: null },
    ],
    createButtons: ["saga", "story"],
    hasInfo: true,
    opensFirstEntry: false,
  }),
  history: section({
    id: "history",
    group: "lore",
    title: "History",
    heading: "History",
    selectPrompt: "Select an event.",
    adminPath: "/admin/history",
    levels: [
      { id: "age", childField: "event" },
      { id: "event", childField: null },
    ],
    createButtons: ["age", "event"],
    hasInfo: true,
    opensFirstEntry: false,
  }),
  character: section({
    id: "character",
    group: "lore",
    file: "characters.json",
    title: "Characters",
    heading: "Character",
    selectPrompt: "Select a character.",
    adminPath: "/admin/characters",
    levels: [
      { id: "faction", childField: "character" },
      { id: "character", childField: null },
    ],
    createButtons: ["faction", "character"],
    hasInfo: true,
    opensFirstEntry: false,
  }),
};

export const WORLD_SECTIONS: readonly SectionConfig[] = [SECTIONS.being, SECTIONS.location, SECTIONS.knowledge];

export const LORE_SECTIONS: readonly SectionConfig[] = [SECTIONS.story, SECTIONS.history, SECTIONS.character];

export const SECTION_LIST: readonly SectionConfig[] = [...WORLD_SECTIONS, ...LORE_SECTIONS];

export function isSectionId(value: string | undefined): value is SectionId {
  return value !== undefined && Object.hasOwn(SECTIONS, value);
}
