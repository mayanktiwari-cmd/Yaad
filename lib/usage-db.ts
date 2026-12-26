import { DataFailure } from "./server-failure";
import { getDbClient } from "./db";

export const VISITOR_DAILY_CAP = 60;
export const APP_DAILY_CAP = 600;

export class UsageCapError extends Error {
  readonly status = 429;
  constructor(message: string) {
    super(message);
    this.name = "UsageCapError";
  }
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Enforces both per-visitor and global app daily caps on model/OCR actions
 * because cookies alone can be cleared.
 */
export async function checkAndRecordUsage(
  visitorId: string,
  bucket: string,
): Promise<void> {
  if (!process.env.AMPLIFY_BACKEND_URL?.trim()) {
    return;
  }

  const db = getDbClient();
  const dayKey = todayKey();

  const [visitorRes, globalRes] = await Promise.all([
    db
      .from("usage")
      .select("id", { count: "exact", head: true })
      .eq("day_key", dayKey)
      .eq("visitor_id", visitorId),
    db
      .from("usage")
      .select("id", { count: "exact", head: true })
      .eq("day_key", dayKey),
  ]);

  if (visitorRes.error) {
    throw new DataFailure("Could not verify visitor cap", visitorRes.error.code);
  }
  if (globalRes.error) {
    throw new DataFailure("Could not verify app cap", globalRes.error.code);
  }

  if ((visitorRes.count ?? 0) >= VISITOR_DAILY_CAP) {
    throw new UsageCapError(
      `Daily limit of ${VISITOR_DAILY_CAP} AI actions reached for this browser. Try again tomorrow.`,
    );
  }
  if ((globalRes.count ?? 0) >= APP_DAILY_CAP) {
    throw new UsageCapError(
      "App daily study cap reached. Please try again tomorrow.",
    );
  }

  const { error } = await db
    .from("usage")
    .insert({ visitor_id: visitorId, day_key: dayKey, bucket });
  if (error) {
    throw new DataFailure("Could not record usage", error.code);
  }
}
