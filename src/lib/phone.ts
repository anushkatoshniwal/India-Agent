/**
 * Phone number normalization & masking helpers.
 * All stored farmer / family phone numbers use international E.164 format (+<country><number>).
 * Bot numbers in env vars (BOLNA_FROM_NUMBER, TWILIO_WHATSAPP_FROM) are kept as configured.
 */

/**
 * Normalizes a phone string into E.164 format (+<country_code><number>).
 * - Strips prefixes like `whatsapp:` (case-insensitive)
 * - Strips spaces, hyphens, parentheses, and dots
 * - Strips leading zeros (unless part of an explicit `00` international prefix)
 * - Only assumes `+91` when the number has no country code (e.g. a 10-digit Indian mobile number)
 */
export function normalizeToE164(raw: string | null | undefined): string {
  if (!raw) return "";

  let cleaned = raw.trim().replace(/^whatsapp:/i, "").trim();
  const hasPlus = cleaned.startsWith("+");

  // Keep digits only
  let digits = cleaned.replace(/\D/g, "");
  if (!digits) return "";

  if (hasPlus) {
    // Strip any accidental leading zeros after '+'
    digits = digits.replace(/^0+/, "");
    return digits ? `+${digits}` : "";
  }

  // Handle '00' international dialing prefix (e.g. 00919876543210 -> +919876543210)
  if (digits.startsWith("00")) {
    digits = digits.slice(2).replace(/^0+/, "");
    return digits ? `+${digits}` : "";
  }

  // Strip leading zeros (e.g. 09876543210 -> 9876543210)
  digits = digits.replace(/^0+/, "");
  if (!digits) return "";

  // Assume +91 only when there is no country code (standard 10-digit local number)
  if (digits.length === 10) {
    return `+91${digits}`;
  }

  // Otherwise assume country code is already included (e.g. 919876543210 or 14155551234)
  return `+${digits}`;
}

/**
 * Formats a phone number for display with middle digits masked (e.g. +91 ••••••3210).
 */
export function maskPhone(phone: string | null | undefined): string {
  const normalized = normalizeToE164(phone);
  if (!normalized) return "—";
  if (normalized.length <= 6) return normalized;

  const last4 = normalized.slice(-4);
  // Show country prefix (+91 or +1 etc.) + bullets + last 4
  const prefix = normalized.startsWith("+91")
    ? "+91"
    : normalized.slice(0, Math.min(3, normalized.length - 4));
  return `${prefix} ••••••${last4}`;
}
