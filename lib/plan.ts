import { z } from "zod";

const reading = z.object({ id: z.uuid(), title: z.string() });
export const planSchema = z.object({
  challenges: z.number().optional(),
  due: z.number().int().nonnegative(),
  recent: reading.extend({ checked_at: z.string(), concepts: z.array(z.object({
    title: z.string(), result: z.enum(["missed", "uncertain", "covered"]),
  })) }).array(),
  next: reading.nullable(),
  links: z.array(z.object({ id: z.uuid(), source: z.uuid(), target: z.uuid(),
    first: z.string(), second: z.string(), reason: z.string() })),
});
export type Plan = z.infer<typeof planSchema>;

export function todaysTasks(plan: Plan) {
  const tasks: { label: string; detail: string; href: string }[] = [];
  if (plan.challenges) tasks.push({
    label: "24-hour memory challenge", detail: plan.challenges + " ready · Recall without looking", href: "/revise#memory",
  });
  if (plan.due) tasks.push({ label: "Review now", detail: plan.due + " due today", href: "/revise" });
  if (plan.challenges) return tasks;
  const sorted = [...plan.recent].sort((a,b) => a.checked_at.localeCompare(b.checked_at));
  for (const status of ["missed", "uncertain"] as const) {
    for (const item of sorted) {
      const concept = item.concepts.find(c => c.result === status);
      const href = "/read?id=" + item.id + "#teach";
      if (concept && !tasks.some(t => t.href === href)) tasks.push({
        label: status === "missed" ? "Try again · " + item.title : "Check · " + item.title,
        detail: concept.title, href,
      });
    }
  }
  const next = plan.next ?? sorted[0];
  if (next && (!tasks.length || plan.next)) tasks.push({
    label: plan.next ? "Explain a new reading" : "Recall from memory",
    detail: next.title, href: "/read?id=" + next.id + "#teach",
  });
  return tasks.slice(0, 3);
}
