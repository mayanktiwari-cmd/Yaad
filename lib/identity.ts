import { z } from "zod";
import { replyLanguage } from "./reply-language";

export const profileFields = z.object({
  name: z.string().trim().max(60),
  profession: z.string().trim().max(80),
  answer_language: replyLanguage.nullable().optional(),
}).strict();

export type Identity = z.infer<typeof profileFields>;
