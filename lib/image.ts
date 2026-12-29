export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png"] as const;
export const MAX_DIMENSION_PX = 1600;
export const MAX_ORIGINAL_BYTES = 15 * 1024 * 1024;
export const JPEG_QUALITY = 0.85;

// Both the camera and gallery submit the same bounded JPEG to the page reader.
export async function pageJpeg(source: ImageBitmap | HTMLVideoElement | HTMLCanvasElement): Promise<Blob> {
  const { width, height } = "videoWidth" in source
    ? fitDimensions(source.videoWidth, source.videoHeight)
    : fitDimensions(source.width, source.height);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Couldn’t prepare a photo on this device.");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, width, height);
  context.drawImage(source, 0, 0, width, height);
  return new Promise((resolve, reject) => {
    canvas.toBlob((jpeg) => jpeg ? resolve(jpeg) : reject(new Error("Couldn’t save this frame.")), "image/jpeg", JPEG_QUALITY);
  });
}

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
