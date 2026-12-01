import { getFileKind, isWithinUploadSize } from "./file-rules";

const MAX_WIDTH = 1600;
const JPEG_QUALITY = 0.85;
const EXIF_SCAN_BYTES = 65_536;

export interface PreparedUpload {
  blob: Blob;
  mimeType: string;
  fileName: string;
}

function toJpegFileName(name: string): string {
  const base = name.replace(/\.[^.]+$/, "");
  return `${base || "bill"}.jpg`;
}

async function hasJpegExifRotation(file: File): Promise<boolean> {
  try {
    const buffer = await file.slice(0, EXIF_SCAN_BYTES).arrayBuffer();
    const view = new DataView(buffer);

    if (view.byteLength < 4 || view.getUint16(0, false) !== 0xffd8) {
      return true;
    }

    let offset = 2;
    while (offset + 4 <= view.byteLength) {
      if (view.getUint8(offset) !== 0xff) {
        return true;
      }

      const marker = view.getUint8(offset + 1);
      if (marker === 0xda || marker === 0xd9) {
        return false;
      }

      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
        offset += 2;
        continue;
      }

      const segmentLength = view.getUint16(offset + 2, false);
      const segmentEnd = offset + 2 + segmentLength;
      if (segmentLength < 2 || segmentEnd > view.byteLength) {
        return true;
      }

      const isExifApp1 =
        marker === 0xe1 &&
        segmentLength >= 16 &&
        view.getUint32(offset + 4, false) === 0x45786966 &&
        view.getUint16(offset + 8, false) === 0x0000;

      if (isExifApp1) {
        const tiffStart = offset + 10;
        const byteOrder = view.getUint16(tiffStart, false);
        if (byteOrder !== 0x4949 && byteOrder !== 0x4d4d) {
          return true;
        }

        const littleEndian = byteOrder === 0x4949;
        if (view.getUint16(tiffStart + 2, littleEndian) !== 0x002a) {
          return true;
        }

        const ifd0Offset = view.getUint32(tiffStart + 4, littleEndian);
        const ifdStart = tiffStart + ifd0Offset;
        if (ifdStart + 2 > segmentEnd) {
          return true;
        }

        const entryCount = view.getUint16(ifdStart, littleEndian);
        for (let i = 0; i < entryCount; i++) {
          const entryOffset = ifdStart + 2 + i * 12;
          if (entryOffset + 12 > segmentEnd) {
            return true;
          }

          const tag = view.getUint16(entryOffset, littleEndian);
          if (tag === 0x0112) {
            const type = view.getUint16(entryOffset + 2, littleEndian);
            const count = view.getUint32(entryOffset + 4, littleEndian);
            if (type !== 3 || count !== 1) {
              return true;
            }
            const orientation = view.getUint16(entryOffset + 8, littleEndian);
            return orientation !== 1;
          }
        }

        return false;
      }

      offset = segmentEnd;
    }

    return true;
  } catch {
    return true;
  }
}

async function isSafeToSendOriginal(
  file: File,
  bitmapWidth: number
): Promise<boolean> {
  if (bitmapWidth > MAX_WIDTH || !isWithinUploadSize(file)) {
    return false;
  }

  if (file.type === "image/png") {
    return true;
  }

  if (file.type === "image/jpeg") {
    return !(await hasJpegExifRotation(file));
  }

  return false;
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

    if (await isSafeToSendOriginal(file, bitmap.width)) {
      return {
        blob: file,
        mimeType: file.type,
        fileName: file.name || "bill",
      };
    }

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
