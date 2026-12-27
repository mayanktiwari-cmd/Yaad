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

export async function checkAndRecordUsage(visitorId: string, bucket: string) {
  const { data, error } = await getDbClient().rpc("reserve_study_usage", {
    p_owner: visitorId, p_action: bucket, p_personal: VISITOR_DAILY_CAP, p_global: APP_DAILY_CAP,
  });
  if (error) throw new DataFailure("Could not reserve study action", error.code);
  if (data === "visitor") throw new UsageCapError(`Daily limit of ${VISITOR_DAILY_CAP} study actions reached. Try again tomorrow.`);
  if (data === "app") throw new UsageCapError("App daily study limit reached. Try again tomorrow.");
  if (data !== "ok") throw new DataFailure("Invalid usage reservation");
}
