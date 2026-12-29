import {
  Apple, Beer, BeerOff, CupSoda, Ellipsis, Flame, GlassWater, Martini, Wine, type LucideIcon,
} from "lucide-react";
import type { Category, CategoryGroup } from "@/lib/categories";

export const CATEGORY_ICONS: Record<Category, LucideIcon> = {
  beer: Beer, wine: Wine, cocktail: Martini, spirit: GlassWater, shot: Flame,
  seltzer: CupSoda, cider: Apple, non_alcoholic: BeerOff, other: Ellipsis,
};
export const GROUP_ICONS: Record<CategoryGroup, LucideIcon> = {
  beer: Beer, wine: Wine, liquor: GlassWater, cocktail: Martini, other: Ellipsis,
};
