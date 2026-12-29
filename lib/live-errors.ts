// The browser SDK wraps the proxy response in an Error. Only display our own
// fixed messages, never the raw response, socket address or provider details.
const messages = {
  key: "Sarvam rejected Yaad’s Voice Agents key (401). The site owner needs to check the key for this workspace.",
  billing: "Sarvam requires payment for this call (402). The site owner can check the Voice Agents balance.",
  access: "Sarvam denied access to this agent (403). The site owner needs to check workspace permissions.",
  agent: "Sarvam couldn’t find the agent (404). Check the three agent IDs and commit a version.",
  settings: "Live tutoring isn’t configured on this site.",
  limit: "The daily study limit is reached. Try again tomorrow.",
  busy: "Sarvam is handling too many calls. Try again in a minute.",
  timeout: "Sarvam took too long to open the call. Please try again.",
  connection: "The live connection was interrupted. Check your network and try again.",
  unavailable: "The live tutor is unavailable. You can still speak or type your explanation.",
} as const;

export function liveFailure(reason: keyof typeof messages) {
  return { code: "voice_" + reason, error: messages[reason] };
}

export function providerFailure(status: number) {
  switch (status) {
    case 401: return liveFailure("key");
    case 402: return liveFailure("billing");
    case 403: return liveFailure("access");
    case 404: return liveFailure("agent");
    case 429: return liveFailure("busy");
    case 504: return liveFailure("timeout");
    default: return liveFailure("unavailable");
  }
}

export function callMessage(error: unknown) {
  if (!(error instanceof Error)) return messages.unavailable;
  if (error.name === "NotAllowedError") return "Allow microphone access in your browser, then try again.";
  if (error.name === "NotFoundError" && error instanceof DOMException) return "Connect a microphone and try again.";
  const code = /"code"\s*:\s*"voice_([a-z]+)"/.exec(error.message)?.[1];
  if (code && Object.hasOwn(messages, code)) return messages[code as keyof typeof messages];
  if ("statusCode" in error && error.statusCode === 401) return "Your session expired. Sign in again.";
  return messages.unavailable;
}
