import { z } from "zod";
import { isLanguage } from "./languages";
import { memorySchema } from "./memory";
import { getDbClient } from "./db";
import { rubricSchema, type Concept } from "./teach";
import { DataFailure } from "./server-failure";
import { TEACH_VERSION } from "./prompts/teach";
import type { Assessment } from "./teach";

export async function memoryQueue(owner: string, details = false) {
  const { data, error } = await getDbClient().rpc("memory_queue", { p_owner: owner, p_details: details });
  if (error) throw new DataFailure("Memory queue", error.code);
  return memorySchema.parse(data);
}

export async function saveCheck(owner: string, id: string, items: Assessment["items"], schedule: boolean, recall: boolean) {
  const { data, error } = await getDbClient().rpc("record_practice", {
    p_owner: owner, p_material: id, p_schedule: schedule, p_recall: recall,
    p_scores: items.map(({ title, result }) => ({ title, result })),
  });
  if (error) throw new DataFailure("Record check", error.code);
  return z.object({ scheduled: z.number(), recallDue: z.string().nullable() }).nullable().parse(data);
}

export async function tutorContext(owner: string, id?: string) {
  const db = getDbClient();
  const [profile, check] = await Promise.all([
    db.from("study_profiles").select("profession, answer_language").eq("visitor_id",owner).maybeSingle(),
    id ? db.from("teach_rubrics").select("last_check").eq("visitor_id",owner).eq("material_id",id).maybeSingle() : null,
  ]);
  if (profile.error || check?.error) throw new DataFailure("Tutor preferences");
  const preferred = profile.data?.answer_language;
  return {
    profession: profile.data?.profession, previousCheck: check?.data?.last_check,
    answerLanguage: isLanguage(preferred) ? preferred : undefined,
  };
}

export async function getRubric(owner: string, id: string, recall = false) {
  let query = getDbClient().from("teach_rubrics").select("concepts")
    .eq("visitor_id", owner).eq("material_id", id);
  if (recall) query = query.lte("recall_due", "now").is("recalled_at", null);
  const { data, error } = await query.maybeSingle();
  if (error) throw new DataFailure("Read concepts", error.code);
  return data ? rubricSchema.parse(data.concepts) : null;
}

export async function saveRubric(owner: string, id: string, concepts: Concept[]) {
  const { error } = await getDbClient().from("teach_rubrics").insert({
    visitor_id: owner, material_id: id, concepts, version: TEACH_VERSION,
  });
  if (error && error.code !== "23505") throw new DataFailure("Save concepts", error.code);
}
