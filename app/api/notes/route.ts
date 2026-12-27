import { getDbClient } from "@/lib/db";
import { noteCursor } from "@/lib/note-page";
import { getMaterialForVisitor } from "@/lib/materials-db";
import { quoteExistsInText } from "@/lib/quote-check";
import { DataFailure, reportFailure } from "@/lib/server-failure";
import { z } from "zod";
import {
  createNoteForVisitor,
  listNotesForVisitor,
  listNotebookTargets,
  NOTE_KINDS,
  type NoteKind,
} from "@/lib/notes-db";
import { getVisitorOrError, jsonWithVisitor } from "@/lib/visitor-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createNoteSchema = z.object({
  requestId: z.string().uuid().default(() => crypto.randomUUID()),
  materialId: z.string().uuid().nullable().optional(),
  kind: z.enum(NOTE_KINDS),
  title: z.string().trim().min(1).max(160),
  header: z.string().trim().max(300).optional(),
  body: z.string().trim().min(1).max(20_000),
  footer: z.string().trim().max(300).optional(),
  sourceQuote: z.string().trim().max(1500).optional(),
});

export async function GET(request: Request) {
  const auth = await getVisitorOrError(request);
  if (!auth.ok) return auth.response;

  const params = new URL(request.url).searchParams;
  const cursor = noteCursor.optional().safeParse(params.get("cursor") ?? undefined);
  if (!cursor.success) {
    return jsonWithVisitor({ error: "Reload Notes to continue." }, 400, auth.session);
  }
  const kindParam = params.get("kind");
  const kind = NOTE_KINDS.includes(kindParam as NoteKind)
    ? (kindParam as NoteKind)
    : undefined;

  try {
    if (params.get("view") === "notebooks") {
      const after = params.get("after") ?? undefined;
      if (after && !z.string().uuid().safeParse(after).success) {
        return jsonWithVisitor({ error: "Invalid notebook cursor." }, 400, auth.session);
      }
      return jsonWithVisitor(await listNotebookTargets(auth.session.visitorId, after), 200, auth.session);
    }
    const owner = auth.session.visitorId;
    const folder = params.get("folder") ?? "";
    const id = params.get("id") ?? undefined;
    if (folder.length > 60 || (id && !z.string().uuid().safeParse(id).success)) {
      return jsonWithVisitor({ error: "Invalid note filter." }, 400, auth.session);
    }
    const page = await listNotesForVisitor(owner, kind, cursor.data, folder, id);
    if (cursor.data) return jsonWithVisitor(page, 200, auth.session);
    const { data, error } = await getDbClient().rpc("note_folders", { p_owner: owner });
    if (error) throw new DataFailure("Folders", error.code);
    return jsonWithVisitor({ ...page, folders: z.array(z.string()).parse(data) }, 200, auth.session);
  } catch (err) {
    return jsonWithVisitor(
      { error: reportFailure("GET notes", err, "Could not load notes.") },
      500,
      auth.session,
    );
  }
}

export async function POST(request: Request) {
  const auth = await getVisitorOrError(request);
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
    if (materialId && kind === "ai") {
      const material = await getMaterialForVisitor(auth.session.visitorId, materialId);
      if (!material) {
        return jsonWithVisitor({ error: "That page is no longer available." }, 404, auth.session);
      }
      if (!quoteExistsInText(sourceQuote ?? "", material.extractedText)) {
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
    if (err instanceof DataFailure && err.code === "PYA01") {
      return jsonWithVisitor({ error: "That page is no longer available." }, 404, auth.session);
    }
    if (err instanceof DataFailure && err.code === "PYA02") {
      return jsonWithVisitor({ error: "This note changed. Reload Notes before retrying." }, 409, auth.session);
    }
    return jsonWithVisitor(
      { error: reportFailure("POST notes", err, "Could not save note.") },
      500,
      auth.session,
    );
  }
}
