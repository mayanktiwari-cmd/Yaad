export const MAX_PDF_PAGES = 10;
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export type DetectedImageMime = "image/jpeg" | "image/png";
export type DetectedUploadMime = DetectedImageMime | "application/pdf";

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const PDF_SIGNATURE = [0x25, 0x50, 0x44, 0x46, 0x2d];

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

export function detectUploadMime(bytes: Uint8Array): DetectedUploadMime | null {
  const img = detectImageMime(bytes);
  if (img) return img;
  if (
    bytes.length >= PDF_SIGNATURE.length &&
    PDF_SIGNATURE.every((byte, index) => bytes[index] === byte)
  ) {
    return "application/pdf";
  }
  return null;
}

export function validateUploadedImage(
  bytes: Uint8Array,
  declaredMime: string,
): { ok: true; mimeType: DetectedImageMime } | { ok: false; error: string } {
  const res = validateUploadedDocument(bytes, declaredMime, false);
  if (!res.ok) return res;
  if (res.mimeType === "application/pdf") {
    return { ok: false, error: "Only real JPEG and PNG images are allowed." };
  }
  return { ok: true, mimeType: res.mimeType };
}

export function validateUploadedDocument(
  bytes: Uint8Array,
  declaredMime: string,
  allowPdf: boolean = true,
): { ok: true; mimeType: DetectedUploadMime } | { ok: false; error: string } {
  if (bytes.length === 0) {
    return { ok: false, error: "The uploaded file is empty." };
  }
  if (bytes.length > MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      error: "File is too large (max 5 MB). Please try a smaller file.",
    };
  }
  const detected = allowPdf ? detectUploadMime(bytes) : detectImageMime(bytes);
  if (!detected) {
    return {
      ok: false,
      error: allowPdf
        ? "Only real JPEG, PNG, or PDF files are allowed."
        : "Only real JPEG and PNG images are allowed.",
    };
  }
  if (declaredMime && declaredMime !== detected) {
    return {
      ok: false,
      error: "File content does not match the declared file type.",
    };
  }
  return { ok: true, mimeType: detected };
}
