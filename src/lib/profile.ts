import { z } from "zod";

export const DRINKING_LEVELS = {
  rookie: "Rookie",
  social: "Social Sipper",
  seasoned: "Seasoned",
  legend: "Legend",
} as const;
export type DrinkingLevel = keyof typeof DRINKING_LEVELS;
export const LEVEL_KEYS = Object.keys(DRINKING_LEVELS) as [DrinkingLevel, ...DrinkingLevel[]];

const MIN_AGE = 18;

/** Latest birth date (YYYY-MM-DD) that is old enough today. */
function latestBirthDate() {
  const d = new Date();
  d.setUTCFullYear(d.getUTCFullYear() - MIN_AGE);
  return d.toISOString().slice(0, 10);
}

export const displayName = z.string().trim().min(1, "Enter a display name").max(40, "Display name is too long");
export const drinkingLevel = z.enum(LEVEL_KEYS, "Pick a drinking level");

export const ProfileInput = z.object({
  display_name: displayName,
  date_of_birth: z.iso.date("Enter your date of birth")
    .refine((d) => d >= "1900-01-01", "Enter a valid date of birth")
    .refine((d) => d <= latestBirthDate(), `You must be ${MIN_AGE} or older`),
  drinking_level: drinkingLevel,
});

export type ProfileDefaults = { display_name?: string; date_of_birth?: string | null; drinking_level?: string | null };
