import { validateUploadedDocument } from "./image-server";
import { insertMaterialForVisitor } from "./materials-db";
import { putOriginal, removeOriginal, storageConfigured } from "./originals";
import { reportFailure } from "./server-failure";
import { checkAndRecordUsage } from "./usage-db";
import type { createMaterialSchema } from "./materials";
import type { z } from "zod";

export async function storeReading(
  visitor: string, input: z.infer<typeof createMaterialSchema>, file: File | null,
) {
  if (!file) return insertMaterialForVisitor(visitor, input);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const check = validateUploadedDocument(bytes, file.type);
  if (!check.ok || input.sourceType !== (check.mimeType === "application/pdf" ? "pdf" : "image")) {
    return null;
  }
  if (!storageConfigured()) return insertMaterialForVisitor(visitor, input);
  await checkAndRecordUsage(visitor, "original_upload");
  const id = crypto.randomUUID();
  await putOriginal(visitor, id, check.mimeType, bytes);
  try {
    return await insertMaterialForVisitor(visitor, {
      ...input, original: { id, mime: check.mimeType },
    });
  } catch (err) {
    await removeOriginal(visitor, id).catch((failure: unknown) =>
      reportFailure("rollback original", failure, "Original cleanup failed."));
    throw err;
  }
}
