import {
  S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand,
  ListObjectsV2Command, DeleteObjectsCommand,
} from "@aws-sdk/client-s3";
import { isUuid } from "./materials";
import type { DetectedUploadMime } from "./image-server";
import { DataFailure } from "./server-failure";

export function storageConfigured() {
  return Boolean(process.env.BUCKET_NAME?.trim() && process.env.BUCKET_REGION?.trim());
}

function storage() {
  if (!storageConfigured()) throw new DataFailure("Original file storage unavailable");
  const client = new S3Client({ region: process.env.BUCKET_REGION, maxAttempts: 2 });
  return { client, Bucket: process.env.BUCKET_NAME };
}

function prefix(visitor: string) {
  if (!isUuid(visitor)) throw new Error("Invalid owner");
  return `yaad/${visitor}/`;
}

export function originalKey(visitor: string, material: string) {
  if (!isUuid(material)) throw new Error("Invalid document");
  return prefix(visitor) + material;
}

export async function putOriginal(
  visitor: string, id: string, mime: DetectedUploadMime, bytes: Uint8Array,
) {
  const { client, Bucket } = storage();
  await client.send(new PutObjectCommand({
    Bucket, Key: originalKey(visitor, id), Body: bytes, ContentType: mime,
    ServerSideEncryption: "AES256", CacheControl: "private, no-store",
  }), { abortSignal: AbortSignal.timeout(18000) });
}

export async function readOriginal(visitor: string, id: string) {
  const { client, Bucket } = storage();
  const object = await client.send(new GetObjectCommand({
    Bucket, Key: originalKey(visitor, id),
  }), { abortSignal: AbortSignal.timeout(18000) });
  if (!object.Body) throw new DataFailure("Missing file contents");
  return object.Body.transformToWebStream();
}

export async function removeOriginal(visitor: string, id: string) {
  const { client, Bucket } = storage();
  await client.send(new DeleteObjectCommand({ Bucket, Key: originalKey(visitor, id) }));
}

export async function removeVisitorOriginals(visitor: string) {
  const { client, Bucket } = storage();
  const Prefix = prefix(visitor);
  // Start at the first remaining key so a retry also handles partial deletion.
  for (;;) {
    const page = await client.send(new ListObjectsV2Command({ Bucket, Prefix }));
    const Objects = (page.Contents ?? []).map(({ Key }) => ({ Key }));
    if (!Objects.length) return;
    const result = await client.send(new DeleteObjectsCommand({ Bucket, Delete: { Objects } }));
    if (result.Errors?.length) throw new DataFailure("Could not delete every original");
    if (!page.IsTruncated) return;
  }
}
