# INDIA AGENT — Build Brief for Antigravity

## 0. Context (read first)
Hackathon: Scaler x Wispr Flow, theme "India Runs on Voice". Submission is a DEMO VIDEO, not a live demo.
Goal: a working end-to-end product, recorded once cleanly. Keep it simple and reliable. Do not over-engineer.

**One-line pitch:** India Agent is an AI caseworker for rural Indians. A farmer just makes a phone call (works on any keypad phone), the agent understands the problem in Hindi, diagnoses it, coordinates documents through a family member's WhatsApp, tells the farmer exactly what to do, and calls back later to follow up until it's solved.

**Why voice call:** ~350M Indians use keypad phones; WhatsApp no longer works on KaiOS/JioPhone. A phone call is the only channel that reaches everyone.

## 1. The demo scenario (build ONLY this)
**Ramesh Kumar, a farmer, did not receive his PM-KISAN ₹2,000 installment.**
Common real causes (from public reporting): incomplete eKYC, name mismatch between Aadhaar and PM-KISAN/bank records, Aadhaar not seeded with bank (NPCI), pending land verification.

Demo flow:
1. Ramesh calls the India Agent number (+91 7965861655, Bolna). Speaks Hindi/Hinglish: "Mera PM Kisan ka paisa nahi aaya."
2. Agent asks short diagnostic questions, one at a time:
   - Full name as on Aadhaar, village, district, state
   - What does the PM-KISAN status/SMS say (if known)? ("eKYC not done", "name mismatch", "Aadhaar not seeded", don't know)
   - Is his mobile number linked to Aadhaar? (decides OTP eKYC vs CSC biometric eKYC)
   - Does someone in the family have WhatsApp? Get that number.
3. While he talks, the **live case page** on screen fills in (name, location, issue, answers, likely causes).
4. Agent sends a WhatsApp message to the family member: asks for a photo of the bank passbook front page.
5. Family member sends the photo on WhatsApp → Gemini reads it → **name on passbook ("Ramesh K.") ≠ name on Aadhaar ("Ramesh Kumar")** → case page shows ⚠ MISMATCH → WhatsApp reply explains the problem and the fix.
6. Agent produces an action plan: where to go (CSC / bank / Aadhaar centre), what to carry, what to say. Sent to family WhatsApp as a short checklist. (SMS to the farmer is shown as "Production: DLT-registered SMS" — not built.)
7. **"Simulate 7 days later" button** on the case page → Bolna makes an OUTBOUND call to Ramesh: "Ramesh ji, kya aap bank gaye? Naam theek hua?" → his answer updates the case status.

## 2. Tech stack
- **Next.js (App Router, TypeScript) on Vercel** — frontend + API routes.
- **Supabase** (free tier) — Postgres + Realtime so the case page updates live.
- **Bolna** — phone voice agent (inbound + outbound calls), Hindi STT/TTS.
- **Twilio WhatsApp Sandbox** — WhatsApp send/receive (bot number whatsapp:+17372508034; users join with "join twilio-trial").
- **Gemini API** (gemini flash model, free tier) — passbook image extraction (vision, JSON output) + diagnosis.
- No other services.

## 3. Environment variables (I will provide values; never hardcode, never expose to client)
```
BOLNA_API_KEY=
BOLNA_AGENT_ID=
BOLNA_FROM_NUMBER=+917965861655
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_WHATSAPP_FROM=whatsapp:+17372508034
GEMINI_API_KEY=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
APP_BASE_URL=            # Vercel URL
```

## 4. Data model (Supabase)
- `cases`: id, farmer_name, farmer_phone, family_whatsapp, village, district, state, language, issue_summary, status_message_reported, mobile_linked_to_aadhaar (bool|null), likely_causes (jsonb), action_plan (jsonb), status (`new` | `diagnosing` | `docs_requested` | `docs_checked` | `action_plan_sent` | `follow_up_done` | `resolved`), created_at, followup_due_at
- `events`: id, case_id, type (`call_started`, `answer`, `whatsapp_sent`, `whatsapp_received`, `doc_checked`, `mismatch`, `plan_sent`, `followup_call`, `note`), text, created_at — this is the timeline shown on the case page
- `documents`: id, case_id, kind (`bank_passbook`), image_url, extracted (jsonb: name, bank_name, ifsc, account_last4), mismatch (bool), mismatch_detail
Enable Realtime on all three tables.

## 5. API endpoints
- `POST /api/bolna/tool/update-case` — called by the Bolna agent during the call (custom function / tool call) with any fields it has learned (name, village, district, state, status message, mobile linked, family WhatsApp). Upserts the case for the caller's phone, writes an `answer` event.
- `POST /api/bolna/tool/request-docs` — called by Bolna once it has the family WhatsApp number. Sends WhatsApp via Twilio: greeting + "please send a clear photo of Ramesh ji's bank passbook front page". Writes `whatsapp_sent` event.
- `POST /api/bolna/webhook` — Bolna post-call webhook (execution data: transcript, extracted data). FALLBACK: if live tool calls are not possible/unreliable, parse the transcript here with Gemini and fill the case after the call. Build this either way.
- `POST /api/whatsapp` — Twilio inbound webhook (form-encoded: From, Body, NumMedia, MediaUrl0, MediaContentType0). If media: download with Basic auth (SID:token), store in Supabase Storage, run Gemini extraction, compare to case.farmer_name, write `documents` row + `doc_checked` / `mismatch` event, reply on WhatsApp with the result + checklist. If text only: reply helpfully, link to the case.
- `POST /api/followup/:caseId` — triggers Bolna outbound call (Bolna API "make call": agent_id, recipient_phone_number, from number, user_data with case context so the agent knows who it is calling and why).
- Verify Twilio signatures on `/api/whatsapp` if time allows (nice-to-have).
- **Check Bolna's current API docs for exact request formats (custom functions, make-call endpoint, webhook payload). Do not guess field names.**

## 6. Name-mismatch logic
Normalise names (lowercase, strip titles like "shri"/"smt", collapse spaces). Mismatch if not equal. If one is an initial-abbreviated form of the other (e.g. "ramesh k." vs "ramesh kumar"), still flag as mismatch with detail "Passbook has initial 'K.' — Aadhaar has full surname 'Kumar'". The agent explains: name differences between Aadhaar and bank/PM-KISAN records are a common reason payments get stuck; fix the bank record (or Aadhaar) so they match.

## 7. Action plan rules (agent + WhatsApp)
Only use these facts. Never invent fees, dates, office names or guarantees.
- eKYC is mandatory for PM-KISAN payments.
- If mobile is linked to Aadhaar: OTP eKYC can be done on the PM-KISAN portal (family member can help).
- If not: biometric eKYC at the nearest CSC (Common Service Centre). Carry Aadhaar.
- Name mismatch: get the name corrected so Aadhaar and bank/PM-KISAN records match (bank branch for bank record; Aadhaar update centre if Aadhaar is wrong), then update via portal or CSC.
- Aadhaar not seeded / NPCI: visit the home bank branch to link Aadhaar to the account.
- Always end with: "Check status again after the correction. India Agent will call you back."
Label anything uncertain as "please confirm at the CSC/bank".

## 8. Safety rules (hard)
- NEVER ask for or store: OTPs, full Aadhaar number, full bank account number, PINs, passwords. Only last 4 digits of account if needed.
- If the caller offers an OTP, the agent says it never needs OTPs and tells them not to share OTPs with anyone.
- The agent never claims to have checked the official portal or fixed anything itself. It diagnoses, guides, coordinates and follows up.
- The agent never says it is a government service. Opening line says it's "India Agent, ek sahayak service".
- Demo uses only a fictional SAMPLE passbook image.

## 9. Bolna agent (configure in Bolna dashboard; give me the prompt + tool definitions)
Language: Hindi with Hinglish allowed. Voice: warm, slow, respectful ("ji"). Short sentences. One question at a time. Read back critical info (name spelling, village) to confirm.
Draft system prompt:
"Aap India Agent hain — kisanon aur gaon ke logon ke liye sarkari kaam mein madad karne wala sahayak. Aap sarkari service nahi hain. Is call mein aap PM-KISAN kist na aane ki samasya samajhte hain. Ek baar mein ek hi sawaal poochiye. Naam, gaon, zila, rajya, PM-KISAN status mein kya likha hai, mobile Aadhaar se juda hai ya nahi, aur parivaar mein kisi ka WhatsApp number poochiye. Har jawab milte hi update_case tool chalaiye. WhatsApp number milte hi request_docs tool chalaiye aur bataiye ki unke parivaar ko WhatsApp par message gaya hai. Kabhi OTP, poora Aadhaar number ya bank account number mat maangiye. Koi fees, tareekh ya guarantee mat bataiye. Ant mein agla kadam saaf batayiye aur kahiye ki India Agent kuch dino mein dobara call karega."
Follow-up call variant (outbound, uses user_data): greet by name, recall the issue and the plan, ask what happened, record the answer via update_case, give the next step.

## 10. Frontend
- `/` — dashboard: list of cases (status chips), big "India Agent" header, the phone number to call, one-line explanation.
- `/case/[id]` — LIVE case page (Supabase Realtime), designed to look great on a screen recording:
  - Header: farmer name, village/district/state, status pill, phone (masked)
  - Left: live timeline of events (call, answers, WhatsApp sent/received, doc check)
  - Right: "Diagnosis" card (likely causes with ✓/⚠/? labels), "Documents" card (passbook thumbnail + extracted fields + ⚠ mismatch banner), "Action plan" checklist
  - Button: "Simulate 7 days later → follow-up call"
  - Small footer: "Production: DLT-registered SMS to the farmer · Official WhatsApp Business number"
- Clean, modern, trustworthy. Light theme, one accent (deep green or deep blue). Large readable type. No gradients/decorative animation. Hindi labels next to English where cheap (e.g. "Status / स्थिति").

## 11. Build order (stop and show me after each phase)
1. **Scaffold**: Next.js + Supabase schema + seed one demo case + `/case/[id]` page with Realtime working (insert an event manually → it appears live). Deploy to Vercel.
2. **WhatsApp**: `/api/whatsapp` webhook + Twilio send helper. Test: I send "hi" → app replies. I send passbook photo → Gemini extraction → mismatch shown on case page + WhatsApp reply.
3. **Bolna**: tool endpoints + post-call webhook + agent prompt. Test: I call the number → case page fills live (or right after the call via webhook fallback).
4. **Follow-up**: "Simulate 7 days later" → outbound call → answer updates case.
5. **Polish**: UI pass, empty/loading/error states, then a full end-to-end rehearsal.

## 12. Definition of done (for the video)
- Call the number → speak Hindi → case page fills.
- WhatsApp asks for passbook → photo sent → ⚠ mismatch caught → fix + checklist on WhatsApp.
- Click "7 days later" → phone rings → follow-up conversation → case updates.
- Nothing claims to submit anything to the government or check official portals.
