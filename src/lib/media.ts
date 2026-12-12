/** Photo handling. Photos are shrunk in the browser and never leave the device. */

export const ACCEPTED_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_PHOTO_BYTES = 12 * 1024 * 1024;
const MAX_EDGE = 1280;
const JPEG_QUALITY = 0.78;

export class PhotoError extends Error {}

/** The same message for any upload a person might try, so nothing is rejected silently. */
export function checkPhoto(file: File): void {
  if (!ACCEPTED_PHOTO_TYPES.includes(file.type)) {
    throw new PhotoError("Use a JPG, PNG or WebP image.");
  }
  if (file.size > MAX_PHOTO_BYTES) {
    throw new PhotoError("That photo is larger than 12 MB. Choose a smaller one.");
  }
}

/**
 * Reads an image file and returns a JPEG data URL no wider than 1280 px.
 * Faces, number plates and documents stay on the device.
 */
export function compressPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new PhotoError("That file could not be opened as an image."));
    };
    image.onload = () => {
      const scale = Math.min(1, MAX_EDGE / Math.max(image.naturalWidth, image.naturalHeight));
      const width = Math.max(1, Math.round(image.naturalWidth * scale));
      const height = Math.max(1, Math.round(image.naturalHeight * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) {
        URL.revokeObjectURL(url);
        reject(new PhotoError("This browser could not resize the photo."));
        return;
      }
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, width, height);
      context.drawImage(image, 0, 0, width, height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", JPEG_QUALITY));
    };
    image.src = url;
  });
}
