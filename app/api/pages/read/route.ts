import { NextResponse } from "next/server";
import { MAX_UPLOAD_BYTES, validateUploadedImage } from "@/lib/image-server";
import { SarvamError } from "@/lib/sarvam/client";
import { isSupportedLanguage, startParseJob } from "@/lib/sarvam/doc-ai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let formData: FormData;
  try {
    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (contentLength > MAX_UPLOAD_BYTES + 128 * 1024) {
      return NextResponse.json(
        { error: "Image is too large (max 5 MB)." },
        { status: 413 },
      );
    }
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Invalid upload payload." },
      { status: 400 },
    );
  }

  const file = formData.get("file");
  const languageRaw = String(formData.get("language") ?? "en-IN");

  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Please attach a JPEG or PNG photo." },
      { status: 400 },
    );
  }
  if (!isSupportedLanguage(languageRaw)) {
    return NextResponse.json(
      { error: "Language must be en-IN or hi-IN." },
      { status: 400 },
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const check = validateUploadedImage(bytes, file.type);
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: 400 });
  }

  try {
    const ext = check.mimeType === "image/png" ? "png" : "jpg";
    const job = await startParseJob(
      { bytes, mimeType: check.mimeType, filename: `page.${ext}` },
      languageRaw,
    );
    return NextResponse.json(job, { status: 202 });
  } catch (err) {
    if (err instanceof SarvamError) {
      const httpStatus = err.status >= 400 && err.status < 600 ? err.status : 502;
      return NextResponse.json({ error: err.message }, { status: httpStatus });
    }
    return NextResponse.json(
      { error: "Unexpected server error while starting page reading." },
      { status: 500 },
    );
  }
}
