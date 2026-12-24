export const CATEGORIES = [
  "beer", "wine", "cocktail", "spirit", "shot", "seltzer", "cider", "non_alcoholic", "other",
] as const;
export type Category = (typeof CATEGORIES)[number];
