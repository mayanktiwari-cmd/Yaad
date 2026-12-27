import { getDbClient } from "./db";
import { rubricSchema, type Concept } from "./teach";
import { DataFailure } from "./server-failure";
import { TEACH_VERSION } from "./prompts/teach";
import type { Assessment } from "./teach";

export async function saveCheck(owner: string, id: string, items: Assessment["items"]) {
  const { error } = await getDbClient().from("teach_rubrics").update({
    last_check: items.map(({title,result}) => ({title,result})), checked_at: new Date().toISOString(),
  }).eq("visitor_id",owner).eq("material_id",id);
  if (error) throw new DataFailure("Record check",error.code);
}

export async function tutorContext(owner: string, id?: string) {
  const db = getDbClient();
  const [profile, check] = await Promise.all([
    db.from("study_profiles").select("profession").eq("visitor_id",owner).maybeSingle(),
    id ? db.from("teach_rubrics").select("last_check").eq("visitor_id",owner).eq("material_id",id).maybeSingle() : null,
  ]);
  if (profile.error || check?.error) throw new DataFailure("Tutor preferences");
  return { profession: profile.data?.profession, previousCheck: check?.data?.last_check };
}

export async function getRubric(owner: string, id: string) {
  const { data, error } = await getDbClient().from("teach_rubrics").select("concepts")
    .eq("visitor_id", owner).eq("material_id", id).maybeSingle();
  if (error) throw new DataFailure("Read concepts", error.code);
  return data ? rubricSchema.parse(data.concepts) : null;
}

export async function saveRubric(owner: string, id: string, concepts: Concept[]) {
  const { error } = await getDbClient().from("teach_rubrics").insert({
    visitor_id: owner, material_id: id, concepts, version: TEACH_VERSION,
  });
  if (error && error.code !== "23505") throw new DataFailure("Save concepts", error.code);
}

export async function queueMissed(owner: string, id: string, missed: string[]) {
  if (!missed.length) return 0;
  const { data, error } = await getDbClient().rpc("queue_missed_ideas", {
    p_owner: owner, p_material: id, p_missed: missed,
  });
  if (error || data !== missed.length) throw new DataFailure("Schedule ideas", error?.code);
  return missed.length;
}
