import { getMaterialForVisitor } from "@/lib/materials-db";
import { quoteExistsInText } from "@/lib/quote-check";
import { reportFailure } from "@/lib/server-failure";
import { z } from "zod";
import {
  createNoteForVisitor,
  listNotesForVisitor,
  NOTE_KINDS,
  type NoteKind,
} from "@/lib/notes-db";
import { getVisitorOrError, jsonWithVisitor } from "@/lib/visitor-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createNoteSchema = z.object({
  materialId: z.string().uuid().nullable().optional(),
  kind: z.enum(NOTE_KINDS),
  title: z.string().trim().min(1).max(160),
  header: z.string().trim().max(300).optional(),
  body: z.string().trim().min(1).max(20_000),
  footer: z.string().trim().max(300).optional(),
  sourceQuote: z.string().trim().max(1500).optional(),
});

export async function GET(request: Request) {
  const auth = getVisitorOrError(request);
  if (!auth.ok) return auth.response;

  const kindParam = new URL(request.url).searchParams.get("kind");
  const kind = NOTE_KINDS.includes(kindParam as NoteKind)
    ? (kindParam as NoteKind)
    : undefined;

  try {
    const notes = await listNotesForVisitor(auth.session.visitorId, kind);
    return jsonWithVisitor({ notes }, 200, auth.session);
  } catch (err) {
    return jsonWithVisitor(
      { error: reportFailure("GET notes", err, "Could not load notes.") },
      500,
      auth.session,
    );
  }
}

export async function POST(request: Request) {
  const auth = getVisitorOrError(request);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonWithVisitor({ error: "Invalid JSON body." }, 400, auth.session);
  }
  const parsed = createNoteSchema.safeParse(body);
  if (!parsed.success) {
    return jsonWithVisitor(
      { error: "Please fill in both title and note text." },
      400,
      auth.session,
    );
  }

  try {
    const { materialId, kind, sourceQuote } = parsed.data;
    if (kind === "ai" && !materialId) {
      return jsonWithVisitor({ error: "Open a saved page to create an AI note." }, 400, auth.session);
    }
    if (materialId) {
      const material = await getMaterialForVisitor(auth.session.visitorId, materialId);
      if (!material) {
        return jsonWithVisitor({ error: "That page is no longer available." }, 404, auth.session);
      }
      if (kind === "ai" && !quoteExistsInText(sourceQuote ?? "", material.extractedText)) {
        return jsonWithVisitor(
          { error: "Copy an exact quote of at least 8 characters from the original page." },
          400,
          auth.session,
        );
      }
    }
    const note = await createNoteForVisitor(auth.session.visitorId, parsed.data);
    return jsonWithVisitor({ note }, 201, auth.session);
  } catch (err) {
    return jsonWithVisitor(
      { error: reportFailure("POST notes", err, "Could not save note.") },
      500,
      auth.session,
    );
  }
}
