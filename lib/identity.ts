import { z } from "zod";

export const profileFields = z.object({
  name: z.string().trim().max(60),
  profession: z.string().trim().max(80),
}).strict();

export type Identity = z.infer<typeof profileFields>;
