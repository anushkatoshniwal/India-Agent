import { normalizeToE164 } from "./phone";

function getTwilioConfig() {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_WHATSAPP_FROM || "whatsapp:+17372508034";

  if (!accountSid || !authToken) {
    throw new Error(
      "Missing TWILIO_ACCOUNT_SID or TWILIO_AUTH_TOKEN environment variable."
    );
  }

  return { accountSid, authToken, from };
}

function toWhatsAppAddress(phone: string): string {
  const trimmed = phone.trim();
  if (trimmed.toLowerCase().startsWith("whatsapp:")) {
    const e164 = normalizeToE164(trimmed);
    return `whatsapp:${e164}`;
  }
  return `whatsapp:${normalizeToE164(trimmed)}`;
}

/**
 * Sends a proactive WhatsApp message via Twilio Programmable Messaging REST API.
 * When TWILIO_CONTENT_SID is configured, uses ContentSid + ContentVariables (required by some trial accounts);
 * otherwise sends a standard Body message.
 */
export async function sendWhatsAppMessage(
  toPhone: string,
  body: string
): Promise<{ sid: string }> {
  const { accountSid, authToken, from } = getTwilioConfig();
  const to = toWhatsAppAddress(toPhone);
  const contentSid = process.env.TWILIO_CONTENT_SID;

  const form = new URLSearchParams();
  form.set("From", from);
  form.set("To", to);
  if (contentSid) {
    form.set("ContentSid", contentSid);
    form.set("ContentVariables", JSON.stringify({ "1": body }));
  } else {
    form.set("Body", body);
  }

  const auth = Buffer.from(`${accountSid}:${authToken}`).toString("base64");
  const res = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: form.toString(),
    }
  );

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Twilio send failed (${res.status}): ${text}`);
  }

  const data = (await res.json()) as { sid: string };
  return { sid: data.sid };
}

/**
 * Downloads inbound media from Twilio MediaUrl0 using HTTP Basic Auth.
 */
export async function downloadTwilioMedia(mediaUrl: string): Promise<{
  buffer: Buffer;
  contentType: string;
}> {
  const { accountSid, authToken } = getTwilioConfig();
  const auth = Buffer.from(`${accountSid}:${authToken}`).toString("base64");

  const res = await fetch(mediaUrl, {
    headers: {
      Authorization: `Basic ${auth}`,
    },
  });

  if (!res.ok) {
    throw new Error(`Failed to download Twilio media (${res.status})`);
  }

  const contentType = res.headers.get("content-type") || "image/jpeg";
  const arrayBuffer = await res.arrayBuffer();
  return {
    buffer: Buffer.from(arrayBuffer),
    contentType,
  };
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function twimlMessageResponse(body: string): Response {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<Response><Message><Body>${escapeXml(body)}</Body></Message></Response>`;
  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "text/xml; charset=utf-8",
    },
  });
}

export function emptyTwimlResponse(): Response {
  return new Response('<?xml version="1.0" encoding="UTF-8"?>\n<Response></Response>', {
    status: 200,
    headers: {
      "Content-Type": "text/xml; charset=utf-8",
    },
  });
}
