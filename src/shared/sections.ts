export type SectionId = "location" | "being" | "history";

export interface LevelConfig {
  id: string;
  /** Field in the JSON file that holds the children; null for the deepest level. */
  childField: string | null;
  /** Heading above the list of children. */
  childrenLabel: string;
}

export interface SectionConfig {
  id: SectionId;
  title: string;
  adminTitle: string;
  adminPath: string;
  /** Ordered from the root of the tree to its leaves. */
  levels: readonly LevelConfig[];
  /** Levels with their own "New …" button in the admin. */
  createButtons: readonly string[];
  hasInfo: boolean;
  /** Show the first root entry when the URL has no key, or an unknown one. */
  opensFirstEntry: boolean;
}

/** Everything that differs between sections. Storage, API and admin are generic. */
export const SECTIONS: Record<SectionId, SectionConfig> = {
  being: {
    id: "being",
    title: "Beings",
    adminTitle: "Being admin",
    adminPath: "/admin",
    levels: [
      { id: "category", childField: "race", childrenLabel: "Races" },
      { id: "race", childField: "subraces", childrenLabel: "Subraces" },
      { id: "subrace", childField: null, childrenLabel: "" },
    ],
    createButtons: ["category", "race"],
    hasInfo: true,
    opensFirstEntry: false,
  },
  location: {
    id: "location",
    title: "Locations",
    adminTitle: "Location admin",
    adminPath: "/admin/locations",
    levels: [
      { id: "world", childField: "continent", childrenLabel: "Continents and other landmasses" },
      { id: "continent", childField: "region", childrenLabel: "Regions" },
      { id: "region", childField: "zone", childrenLabel: "Zones" },
      { id: "zone", childField: null, childrenLabel: "" },
    ],
    createButtons: ["continent", "region", "zone"],
    hasInfo: false,
    opensFirstEntry: true,
  },
  history: {
    id: "history",
    title: "History",
    adminTitle: "History admin",
    adminPath: "/admin/history",
    levels: [
      { id: "timeline", childField: "period", childrenLabel: "Periods" },
      { id: "period", childField: null, childrenLabel: "" },
    ],
    createButtons: ["period"],
    hasInfo: true,
    opensFirstEntry: true,
  },
};

export const SECTION_LIST: readonly SectionConfig[] = Object.values(SECTIONS);

export function isSectionId(value: string | undefined): value is SectionId {
  return value !== undefined && Object.hasOwn(SECTIONS, value);
}
