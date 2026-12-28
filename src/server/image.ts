import sharp from "sharp";
import { AppError } from "./errors.ts";

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const MAX_DIMENSION = 1600;
const SUPPORTED_FORMATS = new Set(["png", "jpeg", "webp", "gif"]);

/** Checks an uploaded image and converts it to a reasonably sized WebP. */
export async function convertUpload(data: Uint8Array): Promise<Buffer> {
  if (data.byteLength > MAX_UPLOAD_BYTES) {
    throw new AppError(413, "The image can be at most 8 MB.");
  }
  try {
    const image = sharp(data);
    const { format } = await image.metadata();
    if (SUPPORTED_FORMATS.has(format)) {
      return await image
        .rotate()
        .resize({ width: MAX_DIMENSION, height: MAX_DIMENSION, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 85 })
        .toBuffer();
    }
  } catch {
    throw new AppError(422, "The file is not a readable image.");
  }
  throw new AppError(422, "Supported formats are PNG, JPEG, WEBP, and GIF.");
}
