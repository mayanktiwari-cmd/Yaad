import { reportFailure } from "@/lib/server-failure";
import { z } from "zod";
import { isUuid } from "@/lib/materials";
import { NotebookConflict, NotebookFull, updateNoteForVisitor } from "@/lib/notes-db";
import { getVisitorOrError, jsonWithVisitor } from "@/lib/visitor-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const section = z.object({
  title: z.string().trim().min(1).max(160),
  header: z.string().trim().max(300).optional(),
  body: z.string().trim().min(1).max(20_000),
  footer: z.string().trim().max(300).optional(),
});

const version = z.iso.datetime({ offset: true });
const updateNoteSchema = z.union([
  section.extend({ updatedAt: version.optional() }).strict(),
  z.object({ append: section, updatedAt: version }).strict(),
]);

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!isUuid(id)) return Response.json({ error: "Invalid note id." }, { status: 400 });
  const auth = await getVisitorOrError(request);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonWithVisitor({ error: "Invalid JSON body." }, 400, auth.session);
  }
  const parsed = updateNoteSchema.safeParse(body);
  if (!parsed.success) {
    return jsonWithVisitor({ error: "Please provide valid title and text." }, 400, auth.session);
  }

  try {
    const note = await updateNoteForVisitor(auth.session.visitorId, id, parsed.data);
    if (!note) return jsonWithVisitor({ error: "Note not found." }, 404, auth.session);
    return jsonWithVisitor({ note }, 200, auth.session);
  } catch (err) {
    if (err instanceof NotebookConflict) {
      return jsonWithVisitor({ error: "This note changed. Check the latest version before saving again." }, 409, auth.session);
    }
    if (err instanceof NotebookFull) {
      return jsonWithVisitor({ error: "This would exceed 20,000 characters. Choose another notebook or shorten the text." }, 400, auth.session);
    }
    return jsonWithVisitor(
      { error: reportFailure("PATCH notes/[id]", err, "Could not update note.") },
      500,
      auth.session,
    );
  }
}
