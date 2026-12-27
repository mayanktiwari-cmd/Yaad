import { studyFailure } from "@/lib/sarvam/failure";
import { issueJob } from "@/lib/reading-job";
import { MAX_UPLOAD_BYTES, validateUploadedDocument } from "@/lib/image-server";
import { SarvamError } from "@/lib/sarvam/client";
import { isSupportedLanguage, startParseJob } from "@/lib/sarvam/doc-ai";
import { checkAndRecordUsage, UsageCapError } from "@/lib/usage-db";
import { errorMessage, getVisitorOrError, jsonWithVisitor } from "@/lib/visitor-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const auth = await getVisitorOrError(request);
  if (!auth.ok) return auth.response;

  let formData: FormData;
  try {
    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (contentLength > MAX_UPLOAD_BYTES + 128 * 1024) {
      return jsonWithVisitor(
        { error: "File is too large (max 5 MB)." },
        413,
        auth.session,
      );
    }
    formData = await request.formData();
  } catch {
    return jsonWithVisitor({ error: "Invalid upload payload." }, 400, auth.session);
  }

  const file = formData.get("file");
  const languageRaw = String(formData.get("language") ?? "en-IN");

  if (!(file instanceof File)) {
    return jsonWithVisitor(
      { error: "Please attach a JPEG, PNG, or PDF file." },
      400,
      auth.session,
    );
  }
  if (!isSupportedLanguage(languageRaw)) {
    return jsonWithVisitor(
      { error: "Choose a supported document language." },
      400,
      auth.session,
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const check = validateUploadedDocument(bytes, file.type, true);
  if (!check.ok) {
    return jsonWithVisitor({ error: check.error }, 400, auth.session);
  }

  try {
    await checkAndRecordUsage(auth.session.visitorId, "doc_ai");
    const ext =
      check.mimeType === "application/pdf"
        ? "pdf"
        : check.mimeType === "image/png"
          ? "png"
          : "jpg";
    const job = await startParseJob(
      { bytes, mimeType: check.mimeType, filename: `page.${ext}` },
      languageRaw,
    );
    return jsonWithVisitor(
      { ...job, jobId: issueJob(auth.session.visitorId, job.jobId), sourceType: check.mimeType === "application/pdf" ? "pdf" : "image" },
      202,
      auth.session,
    );
  } catch (err) {
    if (err instanceof UsageCapError) {
      return jsonWithVisitor({ error: err.message }, 429, auth.session);
    }
    if (err instanceof SarvamError) {
      return jsonWithVisitor(studyFailure("read", err), err.status === 429 ? 429 : 502, auth.session);
    }
    return jsonWithVisitor(
      { error: errorMessage(err, "Unexpected server error while reading file.") },
      500,
      auth.session,
    );
  }
}
