import type { ExtractedPassbook } from "./types";

const RETRY_DELAYS_MS = [2000, 4000, 8000, 16000, 30000];
const RETRYABLE_STATUSES = new Set([429, 500, 503]);
const TOTAL_BUDGET_MS = 280000;
const PER_ATTEMPT_TIMEOUT_MS = 25000;

export const GEMINI_BUSY_MESSAGE =
  "Document check is busy, please try again";

function getCandidateModels(): string[] {
  const primary = (process.env.GEMINI_MODEL || "gemini-3.5-flash-lite").replace(
    /^models\//,
    ""
  );
  const fallbacks = [
    "gemini-3.5-flash-lite",
    "gemini-flash-lite-latest",
    "gemini-3-flash-preview",
    "gemini-3.8-flash",
    "gemini-flash-latest",
  ];
  return Array.from(new Set([primary, ...fallbacks]));
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callGeminiWithRetry(
  apiKey: string,
  payload: Record<string, unknown>
): Promise<string | null> {
  const models = getCandidateModels();
  const deadline = Date.now() + TOTAL_BUDGET_MS;

  // Up to 5 retry attempts (6 total tries) with exponential backoff, cycling through available models
  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
    const remaining = deadline - Date.now();
    if (remaining <= 2000) return null;

    const model = models[attempt % models.length];
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    // flash-lite models reject thinkingConfig (400 INVALID_ARGUMENT)
    let requestPayload = payload;
    if (model.includes("lite") && payload.generationConfig && typeof payload.generationConfig === "object") {
      const gc = { ...(payload.generationConfig as Record<string, unknown>) };
      delete gc.thinkingConfig;
      requestPayload = { ...payload, generationConfig: gc };
    }

    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestPayload),
        signal: AbortSignal.timeout(
          Math.min(PER_ATTEMPT_TIMEOUT_MS, remaining - 1000)
        ),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
          }>;
        };
        const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (rawText) return rawText;
      } else {
        const errSnippet = await res.text().catch(() => "");
        console.error(
          `[Gemini] ${model} attempt ${attempt + 1} failed (${res.status}):`,
          errSnippet.slice(0, 200)
        );
        if (res.status === 401 || res.status === 403) {
          return null;
        }
      }
    } catch (err) {
      console.error(
        `[Gemini] ${model} attempt ${attempt + 1} network/timeout error:`,
        err instanceof Error ? err.message : err
      );
    }

    if (attempt < RETRY_DELAYS_MS.length) {
      const waitMs = Math.min(
        RETRY_DELAYS_MS[attempt],
        Math.max(0, deadline - Date.now() - 2000)
      );
      if (waitMs <= 0) break;
      await sleep(waitMs);
    }
  }

  return null;
}

/**
 * Extracts bank passbook fields from an image using Gemini multimodal JSON output
 * with thinking disabled (thinkingBudget: 0) for low latency.
 */
export async function extractPassbookWithGemini(
  imageBase64: string,
  mimeType: string
): Promise<ExtractedPassbook> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("Missing GEMINI_API_KEY environment variable.");
  }

  const prompt = `You are reading a photo of a bank passbook front page for an Indian citizen support case.
Extract ONLY these 4 fields in JSON:
- "name": Account holder's full name exactly as printed on the passbook (string or null).
- "bank_name": Bank name (string or null).
- "ifsc": IFSC code (string or null).
- "account_last4": ONLY the last 4 digits of the bank account number (string of 4 digits or null). NEVER include the full account number, Aadhaar number, or any PIN/OTP.

If a field is unreadable or not present, set it to null.`;

  const rawText = await callGeminiWithRetry(apiKey, {
    contents: [
      {
        role: "user",
        parts: [
          {
            inlineData: {
              mimeType,
              data: imageBase64,
            },
          },
          {
            text: prompt,
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0,
      thinkingConfig: {
        thinkingBudget: 0,
      },
      responseMimeType: "application/json",
      responseSchema: {
        type: "OBJECT",
        properties: {
          name: { type: "STRING", nullable: true },
          bank_name: { type: "STRING", nullable: true },
          ifsc: { type: "STRING", nullable: true },
          account_last4: { type: "STRING", nullable: true },
        },
        required: ["name", "bank_name", "ifsc", "account_last4"],
      },
    },
  });

  if (!rawText) {
    throw new Error(GEMINI_BUSY_MESSAGE);
  }

  const parsed = JSON.parse(rawText) as ExtractedPassbook;
  const digitsOnly = (parsed.account_last4 || "").replace(/\D/g, "");

  return {
    name: parsed.name?.trim() || null,
    bank_name: parsed.bank_name?.trim() || null,
    ifsc: parsed.ifsc?.trim().toUpperCase() || null,
    account_last4: digitsOnly ? digitsOnly.slice(-4) : null,
  };
}

export interface TranscriptExtractedFields {
  farmer_name?: string | null;
  village?: string | null;
  district?: string | null;
  state?: string | null;
  status_message_reported?: string | null;
  mobile_linked_to_aadhaar?: boolean | null;
  family_whatsapp?: string | null;
  issue_summary?: string | null;
}

/**
 * Fallback post-call transcript parser using Gemini JSON output with retry & model fallback.
 */
export async function extractCaseFieldsFromTranscript(
  transcriptText: string
): Promise<TranscriptExtractedFields> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !transcriptText.trim()) {
    return {};
  }

  const prompt = `Extract structured case details from this Hindi/Marathi/Hinglish phone call transcript between India Agent and a caller about PM-KISAN.
Return ONLY valid JSON with these keys (use null if not mentioned):
- "farmer_name": Full name as on Aadhaar
- "village": Village name
- "district": District name
- "state": State name
- "status_message_reported": What PM-KISAN status or SMS says (e.g. "eKYC not done", "name mismatch", "Aadhaar not seeded", "don't know")
- "mobile_linked_to_aadhaar": boolean (true if yes, false if no, null if unknown)
- "family_whatsapp": Family member's phone/WhatsApp number if mentioned
- "issue_summary": Short 1-line summary of the problem in English

NEVER extract or return OTPs, full Aadhaar numbers, full bank account numbers, or PINs.

Transcript:
${transcriptText}`;

  const rawText = await callGeminiWithRetry(apiKey, {
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0,
      thinkingConfig: {
        thinkingBudget: 0,
      },
      responseMimeType: "application/json",
    },
  });

  if (!rawText) return {};

  try {
    return JSON.parse(rawText) as TranscriptExtractedFields;
  } catch {
    return {};
  }
}
