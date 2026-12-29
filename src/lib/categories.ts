export const CATEGORIES = [
  "beer", "wine", "cocktail", "spirit", "shot", "seltzer", "cider", "non_alcoholic", "other",
] as const;
export type Category = (typeof CATEGORIES)[number];

/** Coarser groups used by the statistics filters. Every category belongs to exactly one. */
export const CATEGORY_GROUPS = {
  beer: { label: "Beer", categories: ["beer"] },
  wine: { label: "Wine", categories: ["wine"] },
  liquor: { label: "Liquor", categories: ["spirit", "shot"] },
  cocktail: { label: "Cocktail", categories: ["cocktail"] },
  other: { label: "Other", categories: ["cider", "seltzer", "non_alcoholic", "other"] },
} as const satisfies Record<string, { label: string; categories: readonly Category[] }>;
export type CategoryGroup = keyof typeof CATEGORY_GROUPS;
export const CATEGORY_GROUP_KEYS = Object.keys(CATEGORY_GROUPS) as CategoryGroup[];
