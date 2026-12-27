import { studyFailure } from "@/lib/sarvam/failure";
import { z } from "zod";
import { buildArxivApiUrl, parseArxivAtomXml, parseArxivId } from "@/lib/arxiv";
import { insertMaterialForVisitor } from "@/lib/materials-db";
import { summarizePaperText } from "@/lib/sarvam/chat";
import { SarvamError } from "@/lib/sarvam/client";
import { checkAndRecordUsage, UsageCapError } from "@/lib/usage-db";
import { errorMessage, getVisitorOrError, jsonWithVisitor } from "@/lib/visitor-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const arxivInputSchema = z.object({ input: z.string().trim().min(4).max(300) });

export async function POST(request: Request) {
  const auth = await getVisitorOrError(request);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonWithVisitor({ error: "Invalid JSON body." }, 400, auth.session);
  }

  const parsed = arxivInputSchema.safeParse(body);
  if (!parsed.success) {
    return jsonWithVisitor(
      { error: "Enter an arXiv ID or arxiv.org link (for example 1706.03762)." },
      400,
      auth.session,
    );
  }

  const arxivId = parseArxivId(parsed.data.input);
  if (!arxivId) {
    return jsonWithVisitor(
      { error: "Only valid arXiv paper IDs or arxiv.org links are supported." },
      400,
      auth.session,
    );
  }

  try {
    await checkAndRecordUsage(auth.session.visitorId, "arxiv");
    const url = buildArxivApiUrl(arxivId);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);
    let xml = "";
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": "YaadStudyApp/1.0" },
        signal: controller.signal,
      });
      if (!res.ok) {
        return jsonWithVisitor(
          { error: `arXiv returned HTTP ${res.status}.` },
          502,
          auth.session,
        );
      }
      xml = await res.text();
    } finally {
      clearTimeout(timer);
    }

    const meta = parseArxivAtomXml(xml, arxivId);
    if (!meta) {
      return jsonWithVisitor(
        { error: `No arXiv paper found for ID ${arxivId}.` },
        404,
        auth.session,
      );
    }

    const fullText = `${meta.title}\n\narXiv: ${meta.arxivId}\n\nAbstract:\n${meta.abstract}`;
    const summaryRes = await summarizePaperText(fullText);
    const material = await insertMaterialForVisitor(auth.session.visitorId, {
      title: meta.title.slice(0, 160),
      sourceType: "arxiv",
      language: "en-IN",
      extractedText: fullText,
      arxivId: meta.arxivId,
      summary: summaryRes.summary,
      summaryPartial: true,
    });

    return jsonWithVisitor({ material }, 201, auth.session);
  } catch (err) {
    if (err instanceof UsageCapError) {
      return jsonWithVisitor({ error: err.message }, 429, auth.session);
    }
    if (err instanceof SarvamError) {
      return jsonWithVisitor(studyFailure("arxiv", err), err.status === 429 ? 429 : 502, auth.session);
    }
    return jsonWithVisitor(
      { error: errorMessage(err, "Could not import arXiv paper.") },
      500,
      auth.session,
    );
  }
}
