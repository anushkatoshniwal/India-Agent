<p align="center">
  <img src="docs/images/icon.png" width="96" alt="India Agent icon">
</p>
<h1 align="center">India Agent</h1>
<p align="center"><b>Sarkari kaam, ek call mein.</b><br>An AI caseworker that sorts out government paperwork over a phone call, and calls you back until it's done.</p>
<p align="center">
  <a href="https://india-agent.vercel.app"><b>Live site</b></a> ·
  <b>Call the agent: +91 79658 61655</b> ·
  <a href="Video/index.html"><b>Demo video</b></a>
</p>
<p align="center"><i>Built for Scaler × Wispr Flow: India Runs on Voice</i></p>

<img src="docs/images/hero.webp" alt="India Agent homepage">

## The problem
Ramesh, a farmer near Pune, stops getting his PM-KISAN instalment. Nobody tells him why. It's usually something small: eKYC, a name mismatch, Aadhaar not linked to the bank. But every fix assumes a smartphone, an app and English, and ~350M Indians still use feature phones ([Counterpoint Research](https://www.counterpointresearch.com/insights/india-feature-phone-market/)).

## The solution
India Agent is a phone number. You call it and speak in your language. It finds what's blocking you, a family member sends the documents, and it **calls you back** with a plan.

| No app | No forms | Your language |
|---|---|---|
| Works on any phone that can take a call | Just talk | Marathi, Hindi, English |

## How it works
```mermaid
flowchart LR
  A[📞 Farmer calls<br/>in Marathi/Hindi/English] --> B[🧠 Agent diagnoses<br/>& opens a case]
  B --> C[📄 Family uploads<br/>documents]
  C --> D[🔍 AI reads & checks<br/>every detail]
  D --> E[📲 Agent calls back<br/>with an action plan]
```

## The moment it clicks
The family uploads Ramesh's passbook. India Agent reads it and compares it with his Aadhaar name:

<img src="docs/images/mismatch.png" width="600" alt="Name mismatch: passbook RAMESH P. vs Aadhaar Ramesh Patil">

**"RAMESH P." ≠ "Ramesh Patil".** A small difference that can hold up the payment. Then it calls him back, in Marathi, to explain what to do next.

<table><tr>
<td><img src="docs/images/case-page.png" alt="Live case page"></td>
<td width="30%"><img src="docs/images/mobile.png" alt="Mobile view"></td>
</tr></table>

## Try it
1. Call **+91 79658 61655** and describe a problem (try Marathi or Hindi).
2. Watch the case update live at **india-agent.vercel.app/case/demo**.
3. Upload the [sample passbook](docs/images/passbook.png) on the case page.
4. Get the follow-up call.

> Note: The voice line uses Bolna trial credits and Twilio WhatsApp is on a trial sandbox (which restricts free-form outbound WhatsApp replies), so the case page includes a direct **Upload document** button for family members during the demo.

## Playbooks
| Playbook | Status |
|---|---|
| PM-KISAN | ✅ Live |
| Ration card | Coming soon |
| Ayushman Bharat | Coming soon |
| Income certificate | Coming soon |
| Old-age pension | Coming soon |

## Tech stack
| Layer | Tools |
|---|---|
| Voice & calls | Bolna, Sarvam (speech-to-text, text-to-speech) |
| Brain | GPT-4o mini (conversation), Gemini (document reading) |
| App | Next.js, Tailwind, Supabase, Vercel |
| Built by voice | Wispr Flow + Google Antigravity |

**Architecture:** Caller dials `+91 79658 61655` → Bolna invokes Next.js tool endpoints (`/api/bolna/tool/update-case`, `/api/bolna/tool/request-docs`) and post-call fallback (`/api/bolna/webhook`) → Supabase stores `cases`, `events`, and `documents` while `/case/[id]` polls every 3s → family uploads passbook to `/api/cases/[id]/upload` → Gemini extracts fields and flags name mismatches → `/api/followup/[caseId]` triggers a Marathi outbound follow-up call via the Bolna API.

## Run it locally
1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.local.example` to `.env.local` and add your Supabase, Bolna, and Gemini keys:
   ```bash
   cp .env.local.example .env.local
   ```
3. Run `supabase/setup.sql` in your Supabase SQL Editor to create tables, RLS policies, the private `documents` bucket, and seed `/case/demo`.
4. Start the dev server:
   ```bash
   npm run dev
   ```

## What's next
- Family documents over WhatsApp (the upload button stands in for it today)
- SMS case updates for keypad phones (after DLT registration)
- More playbooks: each scheme = the questions, documents and checks it needs

## Disclaimer
India Agent is an independent project, **not** a government service and **not** affiliated with any government body. It never asks for OTPs, full Aadhaar or full bank account numbers. The passbook in the demo is fictional. Photos via Pexels: Atul Saini (video), Alex Jaison, Camerawala Pandit, Varun S Deepak, Aravind P.S, Mikhail Nilov, Vikram Aditya.
