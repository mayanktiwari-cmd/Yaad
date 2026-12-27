import { ZodError } from "zod";
import { SarvamError } from "./sarvam/client";

// Database messages can contain the whole rejected row. Keep only the operation and code.
export class DataFailure extends Error {
  constructor(readonly operation: string, readonly code?: string) {
    super(operation);
  }
}

export function reportFailure(operation: string, error: unknown, fallback: string): string {
  let cause = "unexpected_error";
  if (error instanceof DataFailure) {
    const code = /^(?:[A-Z0-9]{5}|PGRST\d{3})$/.test(error.code ?? "") ? error.code : "unknown";
    cause = `${error.operation} (${code})`;
  } else if (error instanceof SarvamError) {
    cause = error.message.startsWith("SARVAM_API_KEY")
      ? "missing SARVAM_API_KEY"
      : error.reason ?? `Sarvam HTTP ${error.status}`;
  } else if (error instanceof ZodError) {
    cause = "invalid_database_response";
  } else if (error instanceof Error) {
    if (error.message.startsWith("VISITOR_SECRET must")) cause = "invalid VISITOR_SECRET";
    else if (error.message.startsWith("Database is not configured")) cause = "missing AMPLIFY_BACKEND_URL";
    else if (error instanceof URIError) cause = "malformed_cookie";
    else if (error instanceof TypeError) cause = "type_or_network_error";
  }
  console.error(JSON.stringify({ operation, cause }));
  return fallback;
}
