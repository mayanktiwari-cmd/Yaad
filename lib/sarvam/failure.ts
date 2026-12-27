import { reportFailure } from "../server-failure";
import { studyErrors } from "../study-errors";
import { SarvamError } from "./client";

export function studyFailure(operation: string, err: SarvamError) {
  const code = err.reason === "truncated" || err.reason === "filtered" ? err.reason
    : err.status === 401 || err.status === 403 || err.message.startsWith("SARVAM_API_KEY")
    ? "setup" : err.status === 402 ? "credits" : err.status === 429 ? "busy"
    : err.status === 504 ? "timeout" : err.status === 502 && (operation === "chat" || operation === "tutor")
      ? "answer" : err.status === 502 ? "format" : "unavailable";
  const error = reportFailure(operation, err, studyErrors[code]);
  return { error, code };
}
