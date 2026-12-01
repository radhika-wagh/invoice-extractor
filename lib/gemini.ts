import { ApiError, GoogleGenAI } from "@google/genai";

const GEMINI_MODEL = process.env.GEMINI_MODEL ?? "gemini-3.8-flash";
const REQUEST_TIMEOUT_MS = 30_000;
const RETRY_BACKOFF_MS = [500, 1500] as const;

const EXTRACT_PROMPT = `Extract the following fields from this bill or invoice as a clearly labelled plain-text list (not JSON):
- Vendor: the seller's business name printed on the bill (not the customer's name)
- Invoice Number: invoice or bill number
- Invoice Date: invoice date (not the order date)
- Seller GSTIN: the seller's GSTIN (not the buyer's)
- Line Items: product lines only (do not include shipping or delivery charges); list each item with name, quantity, rate, and amount
- Total Tax Amount: total tax amount
- Total Amount: full bill amount

Rules:
- If a field is not visible on the bill, write NOT FOUND. Do not guess.
- If a field is visible but unreadable, write UNCLEAR.
- Copy numbers exactly as printed; do not calculate or correct them.
- Bills may be in any language; keep names as printed and do not translate them.
- If the file contains more than one invoice, extract only the first one and add a line at the end: MULTIPLE INVOICES.
- Output only the listed fields.`;

export class MissingApiKeyError extends Error {
  constructor() {
    super("Missing GEMINI_API_KEY");
    this.name = "MissingApiKeyError";
  }
}

export class GeminiTimeoutError extends Error {
  constructor() {
    super("Gemini request timed out");
    this.name = "GeminiTimeoutError";
  }
}

export class EmptyGeminiResponseError extends Error {
  constructor() {
    super("Gemini returned empty text");
    this.name = "EmptyGeminiResponseError";
  }
}

function isTimeoutError(err: unknown): boolean {
  return (
    err instanceof Error &&
    (err.name === "TimeoutError" || err.name === "AbortError")
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function extractFromFile(
  buffer: Buffer,
  mimeType: string
): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new MissingApiKeyError();
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { timeout: REQUEST_TIMEOUT_MS },
  });

  const base64Data = buffer.toString("base64");

  for (let attempt = 0; attempt <= RETRY_BACKOFF_MS.length; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: [
          {
            inlineData: {
              mimeType,
              data: base64Data,
            },
          },
          { text: EXTRACT_PROMPT },
        ],
      });

      const text = response.text?.trim();
      if (!text) {
        throw new EmptyGeminiResponseError();
      }
      return text;
    } catch (err) {
      if (isTimeoutError(err)) {
        throw new GeminiTimeoutError();
      }

      const canRetry =
        err instanceof ApiError &&
        (err.status === 429 || err.status === 503) &&
        attempt < RETRY_BACKOFF_MS.length;

      if (canRetry) {
        await sleep(RETRY_BACKOFF_MS[attempt]);
        continue;
      }

      throw err;
    }
  }

  throw new EmptyGeminiResponseError();
}
