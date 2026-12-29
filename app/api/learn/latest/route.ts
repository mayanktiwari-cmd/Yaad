import { z } from "zod";
import { getDbClient } from "@/lib/db";
import { replyLocale } from "@/lib/reply-language";
import { webContext } from "@/lib/search";
import { DataFailure, reportFailure } from "@/lib/server-failure";
import { getVisitorOrError, jsonWithVisitor } from "@/lib/visitor-http";

const schema = z.object({
  topic: z.string().trim().min(3).max(300),
  answer: z.string().trim().min(1).max(16_500),
  web: webContext.optional(),
  locale: replyLocale.optional(),
}).strict();

// Only commit after the browser has received the final event. A stopped or
// failed stream must never overwrite the learner's last complete answer.
async function latest(request: Request) {
  const auth = await getVisitorOrError(request);
  if (!auth.ok) return auth.response;
  const { session } = auth;
  const reply = (data: object, status = 200) => jsonWithVisitor(data, status, session);
  const owner = session.visitorId;
  try {
    const table = getDbClient().from("last_lessons");
    if (request.method === "GET") {
      const { data, error } = await table.select("lesson").eq("visitor_id", owner).maybeSingle();
      if (error) throw new DataFailure("Get lesson", error.code);
      return reply({ lesson: data ? schema.parse(data.lesson) : null });
    }
    if (request.method === "DELETE") {
      const { error } = await table.delete().eq("visitor_id", owner);
      if (error) throw new DataFailure("Clear lesson", error.code);
    } else {
      if (!request.headers.get("content-type")?.startsWith("application/json")) return reply({ error: "Expected JSON." }, 415);
      const parsed = schema.safeParse(await request.json().catch(() => null));
      if (!parsed.success) return reply({ error: "Invalid lesson." }, 400);
      const { error } = await table.upsert({ visitor_id: owner, lesson: parsed.data }, { onConflict: "visitor_id" });
      if (error) throw new DataFailure("Save lesson", error.code);
    }
    return reply({ ok: true });
  } catch (err) {
    return reply({ error: reportFailure("latest lesson", err, "Lesson storage unavailable.") }, 500);
  }
}

export { latest as GET, latest as PUT, latest as DELETE };
