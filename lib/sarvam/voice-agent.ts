import { z } from "zod";
import { callSarvamJson, SarvamError } from "./client";

const id = z.string().trim().regex(/^[\w-]{2,100}$/);
const agentSchema = z.object({ org_id: id, workspace_id: id, app_id: id });
export type VoiceAgent = z.infer<typeof agentSchema>;

// The ids name an agent made in Sarvam's dashboard. Null hides the live tutor.
export function voiceAgent(): VoiceAgent | null {
  if (!process.env.SARVAM_AGENT_API_KEY?.trim()) return null;
  const parsed = agentSchema.safeParse({
    org_id: process.env.SARVAM_AGENT_ORG_ID,
    workspace_id: process.env.SARVAM_AGENT_WORKSPACE_ID,
    app_id: process.env.SARVAM_AGENT_APP_ID,
  });
  return parsed.success ? parsed.data : null;
}

const sarvamSocket = z.string().refine((value) => {
  if (!URL.canParse(value)) return false;
  const { protocol, hostname } = new URL(value);
  return protocol === "wss:" && (hostname === "sarvam.ai" || hostname.endsWith(".sarvam.ai"));
}, "Unexpected voice address");

// Swap the secret key for a single-use address the browser can connect to.
export function openCall({ org_id, workspace_id, app_id }: VoiceAgent) {
  const key = process.env.SARVAM_AGENT_API_KEY?.trim();
  if (!key) throw new SarvamError("Live tutor is disabled.", 503, false);
  return callSarvamJson({
    model: "voice-agent",
    url: `https://apps.sarvam.ai/api/app-runtime/orgs/${org_id}/workspaces/${workspace_id}/apps/${app_id}/url?interaction_type=call`,
    timeoutMs: 10_000,
    maxRetries: 1,
    schema: z.object({ url: sarvamSocket, reference_id: z.string().min(1) }),
    makeInit: () => ({ method: "GET", cache: "no-store", redirect: "error", headers: { "X-API-Key": key } }),
  });
}
