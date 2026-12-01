import { getFileKind } from "./file-rules";

const MAX_WIDTH = 1600;
const JPEG_QUALITY = 0.85;

export interface PreparedUpload {
  blob: Blob;
  mimeType: string;
  fileName: string;
}

function toJpegFileName(name: string): string {
  const base = name.replace(/\.[^.]+$/, "");
  return `${base || "bill"}.jpg`;
}

export async function prepareBillForUpload(
  file: File
): Promise<PreparedUpload> {
  if (getFileKind(file) === "pdf") {
    return {
      blob: file,
      mimeType: "application/pdf",
      fileName: file.name || "bill.pdf",
    };
  }

  let bitmap: ImageBitmap | null = null;

  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });

    if (bitmap.width > MAX_WIDTH) {
      bitmap.close();
      bitmap = null;
      bitmap = await createImageBitmap(file, {
        imageOrientation: "from-image",
        resizeWidth: MAX_WIDTH,
      });
    }

    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Could not prepare image for upload.");
    }

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, bitmap.width, bitmap.height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) {
            resolve(result);
          } else {
            reject(new Error("Could not encode image as JPEG."));
          }
        },
        "image/jpeg",
        JPEG_QUALITY
      );
    });

    return {
      blob,
      mimeType: "image/jpeg",
      fileName: toJpegFileName(file.name),
    };
  } catch {
    throw new Error(
      "Could not read this image. Please try a JPEG, PNG, or WebP photo."
    );
  } finally {
    bitmap?.close();
  }
}
