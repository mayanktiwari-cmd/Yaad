export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export type DetectedImageMime = "image/jpeg" | "image/png";

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

export function detectImageMime(bytes: Uint8Array): DetectedImageMime | null {
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return "image/jpeg";
  }

  if (
    bytes.length >= PNG_SIGNATURE.length &&
    PNG_SIGNATURE.every((byte, index) => bytes[index] === byte)
  ) {
    return "image/png";
  }

  return null;
}

export function validateUploadedImage(
  bytes: Uint8Array,
  declaredMime: string,
): { ok: true; mimeType: DetectedImageMime } | { ok: false; error: string } {
  if (bytes.length === 0) {
    return { ok: false, error: "The uploaded file is empty." };
  }
  if (bytes.length > MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      error: "Image is too large (max 5 MB). Please try a smaller photo.",
    };
  }
  const detected = detectImageMime(bytes);
  if (!detected) {
    return {
      ok: false,
      error: "Only real JPEG and PNG images are allowed.",
    };
  }
  if (declaredMime && declaredMime !== detected) {
    return {
      ok: false,
      error: "File content does not match the declared image type.",
    };
  }
  return { ok: true, mimeType: detected };
}
