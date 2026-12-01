import { ApiError } from "@google/genai";
import { NextResponse } from "next/server";
import { getFileKind, isWithinUploadSize } from "../../../lib/file-rules";
import {
  BlockedGeminiResponseError,
  EmptyGeminiResponseError,
  GeminiTimeoutError,
  InvalidGeminiJsonError,
  MissingApiKeyError,
  extractFromFile,
} from "../../../lib/gemini";

export const runtime = "nodejs";
export const maxDuration = 60;

function redactApiKey(message: string): string {
  return message.replace(/AIza[0-9A-Za-z_-]*/g, "[redacted]");
}

export async function POST(req: Request) {
  if (!process.env.GEMINI_API_KEY) {
    return NextResponse.json(
      { error: "Server configuration error." },
      { status: 500 }
    );
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json(
      { error: "Invalid upload request." },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "No file provided." },
      { status: 400 }
    );
  }

  const kind = getFileKind(file);
  if (kind === "unsupported") {
    return NextResponse.json(
      {
        error:
          "Unsupported file type. Please choose a JPEG, PNG, WebP image, or a PDF.",
      },
      { status: 415 }
    );
  }

  if (!isWithinUploadSize(file)) {
    const message =
      kind === "pdf"
        ? "Large PDFs (over 4 MB) can't be sent yet. Please choose a smaller PDF or upload photos of the pages."
        : "File too large (max 4 MB).";
    return NextResponse.json({ error: message }, { status: 413 });
  }

  const mimeType = file.type || (kind === "pdf" ? "application/pdf" : "");

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const invoice = await extractFromFile(buffer, mimeType);
    return NextResponse.json(invoice);
  } catch (err) {
    if (err instanceof ApiError) {
      console.error("Extract API error:", err.status, redactApiKey(err.message));

      if (err.status === 404) {
        return NextResponse.json(
          { error: "Configured AI model was not found." },
          { status: 404 }
        );
      }

      if (err.status === 429) {
        return NextResponse.json(
          { error: "Rate limited. Please wait a moment and try again." },
          { status: 429 }
        );
      }

      if (err.status === 400 || err.status === 401 || err.status === 403) {
        return NextResponse.json(
          { error: "API key or request problem, check server config" },
          { status: 500 }
        );
      }

      return NextResponse.json(
        { error: "Failed to extract bill details. Please try again." },
        { status: 500 }
      );
    }

    const errorName = err instanceof Error ? err.name : "UnknownError";
    const errorMessage =
      err instanceof Error ? redactApiKey(err.message) : "Unknown error";
    console.error("Extract error:", errorName, errorMessage);

    if (err instanceof GeminiTimeoutError) {
      return NextResponse.json(
        { error: "Took too long, try again." },
        { status: 504 }
      );
    }

    if (err instanceof BlockedGeminiResponseError) {
      return NextResponse.json(
        { error: "The model could not process this bill." },
        { status: 502 }
      );
    }

    if (err instanceof EmptyGeminiResponseError) {
      return NextResponse.json(
        { error: "No text returned, try again." },
        { status: 502 }
      );
    }

    if (err instanceof InvalidGeminiJsonError) {
      return NextResponse.json(
        { error: "Could not read structured data from the model response. Please try again." },
        { status: 502 }
      );
    }

    if (err instanceof MissingApiKeyError) {
      return NextResponse.json(
        { error: "Server configuration error." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { error: "Failed to extract bill details. Please try again." },
      { status: 500 }
    );
  }
}
