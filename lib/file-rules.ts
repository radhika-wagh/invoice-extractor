export const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
] as const;

export const ACCEPT_TYPES =
  "image/jpeg,image/png,image/webp,application/pdf,.jpg,.jpeg,.png,.webp,.pdf";

// Vercel functions limit request size (about 4.5 MB), so we will shrink images before sending them on Day 3.
export const MAX_FILE_SIZE = 10 * 1024 * 1024;
export const MAX_UPLOAD_SIZE = 4 * 1024 * 1024;

export type FileKind = "image" | "pdf" | "unsupported";

export function getFileKind(file: File): FileKind {
  if (
    file.type === "image/jpeg" ||
    file.type === "image/png" ||
    file.type === "image/webp"
  ) {
    return "image";
  }

  if (file.type === "application/pdf") {
    return "pdf";
  }

  if (file.type === "" && file.name.toLowerCase().endsWith(".pdf")) {
    return "pdf";
  }

  return "unsupported";
}

function isHeicFile(file: File): boolean {
  const type = file.type.toLowerCase();
  const name = file.name.toLowerCase();
  return (
    type === "image/heic" ||
    type === "image/heif" ||
    name.endsWith(".heic") ||
    name.endsWith(".heif")
  );
}

export function getFileValidationError(file: File): string | null {
  if (isHeicFile(file)) {
    return "HEIC/HEIF photos are not supported. Please convert to JPEG, PNG, or WebP, or upload a PDF.";
  }

  if (getFileKind(file) === "unsupported") {
    return "Unsupported file type. Please choose a JPEG, PNG, WebP image, or a PDF.";
  }

  if (file.size > MAX_FILE_SIZE) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
    return `File is too large (${sizeMb} MB). Maximum size is 10 MB.`;
  }

  return null;
}

export function isWithinUploadSize(blob: Blob): boolean {
  return blob.size <= MAX_UPLOAD_SIZE;
}

export function getUploadSizeError(
  blob: Blob,
  kind: "image" | "pdf"
): string | null {
  if (isWithinUploadSize(blob)) {
    return null;
  }

  if (kind === "pdf") {
    return "Large PDFs (over 4 MB) can't be sent yet. Please choose a smaller PDF or upload photos of the pages.";
  }

  return "Image is still over 4 MB after shrinking. Please choose a smaller or clearer photo.";
}
