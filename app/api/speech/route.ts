import { hasBulbul, isLanguage, languages, speechLanguage } from "@/lib/languages";
import { z } from "zod";
import { MAX_SPEECH_CHARS, MAX_VOICE_BYTES, recordingType } from "@/lib/speech";
import { isUuid } from "@/lib/materials";
import { getMaterialForVisitor } from "@/lib/materials-db";
import { dictateNote, noteKind } from "@/lib/sarvam/dictate";
import { readAloud, transcribe } from "@/lib/sarvam/speech";
import { studyFailure } from "@/lib/sarvam/failure";
import { SarvamError } from "@/lib/sarvam/client";
import { checkAndRecordUsage, UsageCapError } from "@/lib/usage-db";
import { getVisitorOrError, jsonWithVisitor } from "@/lib/visitor-http";
import { reportFailure } from "@/lib/server-failure";

export const runtime = "nodejs";
const passage = z.object({ language: z.enum(languages).optional(), text: z.string().trim().min(1).max(MAX_SPEECH_CHARS) });

export async function POST(request: Request) {
  const auth = await getVisitorOrError(request);
  if (!auth.ok) return auth.response;
  const { session } = auth;
  const fail = (error: string, status = 400) => jsonWithVisitor({ error }, status, session);
  const type = request.headers.get("content-type") ?? "";
  const size = Number(request.headers.get("content-length"));
  if (!process.env.AMPLIFY_BACKEND_URL?.trim()) return fail("Storage unavailable.", 503);
  try {
    if (type.startsWith("application/json")) {
      if (size > 8192) return fail("Choose a shorter passage.", 413);
      const input = passage.safeParse(await request.json().catch(() => null));
      if (!input.success) return fail("Choose a passage to read.");
      const language = input.data.language ?? speechLanguage(input.data.text);
      if (!hasBulbul(language)) return fail("Bulbul has no voice for this language. Choose a translation for playback.", 422);
      await checkAndRecordUsage(session.visitorId, "listen");
      const audio = await readAloud(input.data.text, language);
      return jsonWithVisitor({ audio }, 200, session);
    }

    if (!type.startsWith("multipart/form-data")) return fail("Unknown speech request.", 415);
    if (size > MAX_VOICE_BYTES + 8192) return fail("Try a shorter recording.", 413);
    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    const language = form?.get("language") ?? undefined;
    if (language !== undefined && !isLanguage(language)) return fail("Choose a supported spoken language.");
    if (!(file instanceof File) || file.size > MAX_VOICE_BYTES) return fail("Record up to 27 seconds.");
    const ext = recordingType(new Uint8Array(await file.arrayBuffer()), file.type);
    if (!ext) return fail("Unsupported audio. Try recording again in a different browser.");
    const note = form?.get("note") ?? undefined;
    if (note === undefined) {
      await checkAndRecordUsage(session.visitorId, "transcribe");
    } else {
      const kind = noteKind.safeParse(note);
      const material = form?.get("material") ?? "";
      if (!kind.success || typeof material !== "string" || (material && !isUuid(material))) {
        return fail("Choose a note to dictate into.");
      }
      const page = material ? await getMaterialForVisitor(session.visitorId, material) : null;
      if (material && !page) return fail("Reading unavailable.", 404);
      await checkAndRecordUsage(session.visitorId, "dictate");
      const dictated = await dictateNote(file, ext, { kind: kind.data, language, page: page?.extractedText });
      if (!dictated.transcript) return fail("No speech detected. Try speaking closer to the microphone.", 422);
      return jsonWithVisitor(dictated, 200, session);
    }
    const result = await transcribe(file, ext, language);
    if (!result.transcript) return fail("No speech detected. Try speaking closer to the microphone.", 422);
    return jsonWithVisitor(result, 200, session);
  } catch (err) {
    if (err instanceof UsageCapError) return fail(err.message, 429);
    if (err instanceof SarvamError) {
      return jsonWithVisitor(studyFailure("speech", err), err.status === 429 ? 429 : 502, session);
    }
    return fail(reportFailure("speech", err, "Speech unavailable."), 500);
  }
}
