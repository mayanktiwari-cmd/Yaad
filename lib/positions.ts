import { z } from "zod";

export const position = z.object({
  page: z.number().int().min(1).max(50),
  paragraph: z.number().int().min(0).max(50000),
  fraction: z.number().min(0).max(1),
  horizontal: z.number().min(0).max(1),
  text_mode: z.boolean(),
  zoom: z.number().int().min(75).max(200).multipleOf(25),
});

export const checkpoint = position.extend({
  id: z.uuid(), at: z.iso.datetime(), closed: z.boolean(),
}).strict();

export type Position = z.infer<typeof position>;
export type Recent = Position & {
  material_id: string; observed_at: string; closed_at: string | null; materials: { title: string };
};
