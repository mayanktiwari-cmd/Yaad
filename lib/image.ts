export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png"] as const;
export const MAX_DIMENSION_PX = 1600;
export const MAX_ORIGINAL_BYTES = 15 * 1024 * 1024;
export const JPEG_QUALITY = 0.85;

export interface Dimensions {
  width: number;
  height: number;
}

export function isAllowedImageType(mimeType: string): boolean {
  return (ALLOWED_IMAGE_TYPES as readonly string[]).includes(mimeType);
}

export function fitDimensions(
  width: number,
  height: number,
  maxSide: number = MAX_DIMENSION_PX,
): Dimensions {
  if (width <= 0 || height <= 0 || maxSide <= 0) {
    throw new Error("Image dimensions must be positive numbers.");
  }
  const longest = Math.max(width, height);
  if (longest <= maxSide) {
    return { width: Math.round(width), height: Math.round(height) };
  }
  const scale = maxSide / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
