import { z } from "zod";
import { getDbClient } from "./db";
import { position } from "./positions";
import { DataFailure } from "./server-failure";

const fields = "page,paragraph,fraction,horizontal,text_mode,zoom";

export async function readingPosition(owner: string, id: string) {
  const { data, error } = await getDbClient().from("reading_positions").select(fields)
    .eq("visitor_id", owner).eq("material_id", id).maybeSingle();
  if (error) throw new DataFailure("Load position", error.code);
  return position.nullable().parse(data);
}

const recent = position.extend({
  material_id: z.uuid(), observed_at: z.string(), closed_at: z.string().nullable(),
  materials: z.object({ title: z.string() }),
});

export async function recentReadings(owner: string) {
  const { data, error } = await getDbClient().from("reading_positions")
    .select(fields + ",material_id,observed_at,closed_at,materials!inner(title)")
    .eq("visitor_id", owner).eq("materials.visitor_id", owner)
    .order("observed_at", { ascending: false }).limit(3);
  if (error) throw new DataFailure("Load reading history", error.code);
  return recent.array().parse(data);
}
