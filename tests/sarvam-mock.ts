import type { TestContext } from "node:test";

type Body = {
  model: string; stream?: boolean; reasoning_effort?: string | null; max_tokens?: number;
  messages: Array<{ role: string; content: string }>; state?: string;
  response_format?: { json_schema: { name: string } };
};

export function offline(t: TestContext) {
  const before = process.env;
  process.env = { ...before, MOCK_AI: "false", SARVAM_API_KEY: "offline-placeholder" };
  t.after(() => { process.env = before; });
}

// Mimics Sarvam's v2 stream: small pieces, a finish reason, usage, then [DONE].
export function streamed(text: string, finish = "stop", cached = 0) {
  const pieces = text.match(/[\s\S]{1,7}/gu) ?? [];
  const events = [
    ...pieces.map((content) => ({ choices: [{ delta: { content }, finish_reason: null }] })),
    { choices: [{ delta: {}, finish_reason: finish }] },
    { choices: [], usage: { prompt_tokens: 9, completion_tokens: 3, prompt_tokens_details: { cached_tokens: cached } } },
  ].map((event) => `data: ${JSON.stringify(event)}\n\n`).join("") + "data: [DONE]\n\n";
  // Split on odd byte positions so characters and lines are cut across reads.
  const bytes = new TextEncoder().encode(events);
  return new Response(new ReadableStream({
    start(controller) {
      for (let i = 0; i < bytes.length; i += 11) controller.enqueue(bytes.slice(i, i + 11));
      controller.close();
    },
  }), { headers: { "content-type": "text/event-stream" } });
}

// Answers in order for the tutor, a fixed verdict from Prism, and chosen web facts.
export function mockSarvam(t: TestContext, { answers, grounded = 0.9, evidence = { facts: [] } }: {
  answers: Array<string | [finish: string, text: string]>; grounded?: number | null; evidence?: object;
}) {
  offline(t);
  const seen: { tutor: Body[]; prism: Body[]; evidence: Body[] } = { tutor: [], prism: [], evidence: [] };
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body)) as Body;
    if (url.endsWith("/systemone")) {
      seen.prism.push(body);
      if (grounded === null) return new Response(null, { status: 503 });
      return Response.json({ answers: { supported: { type: "noul", noul: grounded } } });
    }
    if (body.response_format) {
      seen.evidence.push(body);
      return Response.json({ choices: [{ message: { content: JSON.stringify(evidence) } }] });
    }
    const answer = answers[Math.min(seen.tutor.length, answers.length - 1)];
    seen.tutor.push(body);
    return typeof answer === "string" ? streamed(answer) : streamed(answer[1], answer[0]);
  });
  return seen;
}
