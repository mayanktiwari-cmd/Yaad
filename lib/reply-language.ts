import { z } from "zod";
import { languages } from "./languages";

export const replyLanguage = z.enum(languages);
export const replyLocale = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("direct"), language: replyLanguage }),
  z.object({ kind: z.literal("translated"), language: replyLanguage, text: z.string().min(1).max(5000) }),
  z.object({ kind: z.literal("unavailable"), language: replyLanguage }),
]);
export type ReplyLocale = z.infer<typeof replyLocale>;
