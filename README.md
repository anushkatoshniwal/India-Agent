# India Agent

**Any government paperwork. Any phone. Just call.**

India Agent is an AI caseworker for citizens in India who need help with government paperwork—built for the ~350M Indians on simple keypad phones who cannot use web portals or smartphone apps.

- **Live Demo:** https://india-agent.vercel.app
- **Helpline (Voice AI):** `+91 79658 61655`
- **Live Case Page:** https://india-agent.vercel.app/case/demo

---

## How It Works

1. **You call:** Dial from any keypad or smartphone and speak in your language (Marathi, Hindi, Hinglish, English, and 9 more Indian languages).
2. **Diagnose:** India Agent asks short, one-at-a-time questions to pinpoint what is blocking your application or payment (e.g. PM-KISAN eKYC, name mismatch, or NPCI bank seeding).
3. **Check documents:** A family member uploads a photo of the bank passbook (in production via WhatsApp). Gemini Vision extracts the details and flags mismatches (e.g. `RAMESH P.` vs `Ramesh Patil`).
4. **Action plan & follow-up:** You get a clear checklist of where to go (CSC, bank branch, or official portal) and what to carry—and India Agent calls you back days later to follow up until it is sorted.

---

## Tech Stack

- **Voice AI & Telephony:** [Bolna](https://www.bolna.ai) (inbound & outbound calls, tool calling, knowledge base RAG)
- **Indian-Language Speech:** [Sarvam AI](https://www.sarvam.ai) (`saaras:v4` auto language detection STT, `bulbul:v3` TTS)
- **LLM & Document Vision:** OpenAI `gpt-4o-mini` (via Bolna) + Google **Gemini** (`gemini-3.5-flash-lite` with retry & fallback)
- **Web App & API:** Next.js (App Router, TypeScript) on **Vercel**
- **Database & Private Storage:** **Supabase** (Postgres, RLS, private `documents` bucket)
- **Built by Voice:** [Wispr Flow](https://wisprflow.ai) + Google Antigravity

---

## Setup

1. **Clone & install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment variables:**
   Copy `.env.local.example` to `.env.local` and fill in your keys:
   ```bash
   cp .env.local.example .env.local
   ```
3. **Set up Supabase:**
   Run [supabase/setup.sql](supabase/setup.sql) in your Supabase SQL Editor. It creates `cases`, `events`, and `documents`, enables RLS, creates the private `documents` storage bucket, and seeds `/case/demo` + 4 sample cases.
4. **Run locally:**
   ```bash
   npm run dev
   ```
   Open http://localhost:3000 (and http://localhost:3000/case/demo).

---

## Disclaimer

- India Agent is an independent AI assistant (**not** a government service and **not** affiliated with any government body).
- It never asks for OTPs, full Aadhaar numbers, full bank account numbers, or PINs, and never submits applications on your behalf.
- The sample bank passbook (`public/sample-bank-passbook.png`) is fictional.
- Stock photos and hero video are used via [Pexels](https://www.pexels.com) (Atul Saini, Alex Jaison, Camerawala Pandit, Varun S Deepak, Aravind P.S, Mikhail Nilov, Vikram Aditya).
