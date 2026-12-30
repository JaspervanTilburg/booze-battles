import { z } from "zod";
import { CATEGORIES } from "@/lib/categories";

/** Jasper's answer to a photo: what he says, whether it counts, and the drink he sees. */
export const Judgement = z.object({
  approved: z.boolean().describe("true when there is a recognisable drink to log"),
  name: z.string().max(100).describe("Brand or drink name, e.g. 'Heineken' or 'Negroni'. Empty when there is no drink"),
  category: z.enum(CATEGORIES),
  container: z.string().max(100).describe("can, bottle, pint glass, wine glass, ..."),
  volume_ml: z.number().min(0).max(5000).describe("Whole millilitres"),
  abv_pct: z.number().min(0).max(100),
  confidence: z.number().min(0).max(1),
  comment: z.string().max(600).describe("Jasper's chat message, in Dutch"),
});
export type Judgement = z.infer<typeof Judgement>;

export const MAX_REPLY_LENGTH = 300;
