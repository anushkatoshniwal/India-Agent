"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useInView,
  useScroll,
  useTransform,
} from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  FileCheck2,
  Globe2,
  Lock,
  Mic,
  PhoneCall,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { maskPhone } from "@/lib/phone";
import { getPlaybook, PLAYBOOK_LIST } from "@/lib/playbooks";
import { CASE_STATUS_META } from "@/lib/status";
import type { CaseRecord } from "@/lib/types";

interface ShowcaseHomeProps {
  cases: CaseRecord[];
  configured: boolean;
  loadError: string | null;
  helplineDisplay: string;
}

const GREETINGS = [
  { text: "Namaste", script: "नमस्ते" },
  { text: "Vanakkam", script: "வணக்கம்" },
  { text: "Namaskara", script: "ನಮಸ್ಕಾರ" },
  { text: "Nomoshkar", script: "নমস্কার" },
  { text: "Sat Sri Akal", script: "ਸਤ ਸ੍ਰੀ ਅਕਾਲ" },
  { text: "Hello", script: "भारत" },
];

const PAIN_POINTS = [
  {
    num: "01",
    title: "Confusing portals",
    desc: "Dozens of state and central websites built for English-literate desktop users, not someone on a ₹1,000 phone.",
  },
  {
    num: "02",
    title: "Rejections over tiny mistakes",
    desc: "One initial difference — \"RAMESH P.\" on a passbook vs \"Ramesh Patil\" on Aadhaar — silently blocks ₹2,000 for months.",
  },
  {
    num: "03",
    title: "Paying middlemen for basic forms",
    desc: "Without clear guidance, families lose a day's wages and pay touts just to know which document is missing.",
  },
];

const HOW_IT_WORKS = [
  {
    step: "01",
    title: "Call",
    hindi: "कॉल करें",
    desc: "Dial from any keypad or smartphone. No app, no login, no typing.",
    image: "/media/phone-call.webp",
    alt: "Man speaking on a mobile phone outside a village home",
  },
  {
    step: "02",
    title: "Diagnose",
    hindi: "जाँच",
    desc: "India Agent asks short questions one at a time in your language.",
    image: "/media/farmer.webp",
    alt: "Indian farmer standing in a green rice field",
  },
  {
    step: "03",
    title: "Check documents",
    hindi: "दस्तावेज़ जाँच",
    desc: "A family member uploads a passbook photo; Gemini catches spelling mismatches.",
    image: "/media/documents.webp",
    alt: "Hands checking paperwork and documents on a wooden table",
  },
  {
    step: "04",
    title: "Clear action plan",
    hindi: "अगला कदम",
    desc: "Exact checklist: which bank, CSC, or portal to visit and what to carry.",
    image: "/media/village-shop.webp",
    alt: "Local shopkeeper at a rural service counter",
  },
  {
    step: "05",
    title: "Follow-up call",
    hindi: "दोबारा कॉल",
    desc: "Days later, India Agent calls back to make sure the issue is actually solved.",
    image: "/media/community.webp",
    alt: "Women gathered outside a home in rural India",
  },
];

const DEMO_STEPS = [
  {
    tag: "1 · Call",
    title: "Ramesh dials from his keypad phone",
    detail: "\"Mera PM Kisan ka ₹2,000 kist nahi aaya.\"",
  },
  {
    tag: "2 · Diagnose",
    title: "Agent narrows down the bottleneck",
    detail: "Confirms Aadhaar name (Ramesh Patil, Wadgaon, Pune), and mobile-Aadhaar link.",
  },
  {
    tag: "3 · Document Check",
    title: "Family uploads his bank passbook photo",
    detail: "Gemini Vision reads name, bank, IFSC, and last 4 digits.",
  },
  {
    tag: "4 · Mismatch Caught",
    title: "⚠ Passbook \"RAMESH P.\" ≠ Aadhaar \"Ramesh Patil\"",
    detail: "Pinpoints why Direct Benefit Transfer is stuck.",
  },
  {
    tag: "5 · Action Plan",
    title: "Clear steps: visit home bank branch",
    detail: "Match passbook name to Aadhaar and confirm NPCI seeding.",
  },
  {
    tag: "6 · Follow-up",
    title: "7 days later: India Agent calls Ramesh back",
    detail: "Asks if the bank updated his name and closes the loop.",
  },
];

const KB_SERVICES = [
  "PAN Card",
  "Aadhaar Update",
  "Voter ID (EPIC)",
  "Indian Passport",
  "Driving Licence",
  "Ration Card",
  "Ayushman Bharat (PM-JAY)",
  "Income Certificate",
  "Caste Certificate",
  "Domicile Certificate",
  "Birth Certificate",
  "Old-Age & Widow Pension",
  "PM-KISAN",
  "Jan Dhan Account (PMJDY)",
  "Udyam (MSME) Registration",
  "FSSAI Food Licence",
  "GST Registration",
  "Land Record & Mutation",
];

const SUPPORTED_LANGUAGES = [
  { name: "Hindi", native: "हिन्दी" },
  { name: "Hinglish", native: "Hindi + English" },
  { name: "English", native: "Indian English" },
  { name: "Kannada", native: "ಕನ್ನಡ" },
  { name: "Tamil", native: "தமிழ்" },
  { name: "Telugu", native: "తెలుగు" },
  { name: "Marathi", native: "मराठी" },
  { name: "Bengali", native: "বাংলা" },
  { name: "Gujarati", native: "ગુજરાતી" },
  { name: "Malayalam", native: "മലയാളം" },
  { name: "Punjabi", native: "ਪੰਜਾਬੀ" },
  { name: "Odia", native: "ଓଡ଼ିଆ" },
  { name: "Assamese", native: "অসমীয়া" },
];

const BUILT_WITH = [
  { name: "Bolna", role: "Voice orchestration & telephony" },
  { name: "Sarvam", role: "Indian-language STT & TTS" },
  { name: "Gemini", role: "Document vision & diagnosis" },
  { name: "Supabase", role: "Database & private storage" },
  { name: "Vercel", role: "Next.js hosting" },
  { name: "Antigravity", role: "Agentic engineering IDE" },
  { name: "Wispr Flow", role: "Built by voice" },
];

function CountUpStat({ target, suffix = "" }: { target: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (!inView) return;
    let frame = 0;
    const totalFrames = 32;
    const timer = setInterval(() => {
      frame += 1;
      const progress = Math.min(frame / totalFrames, 1);
      setValue(Math.round(target * progress));
      if (progress >= 1) clearInterval(timer);
    }, 22);
    return () => clearInterval(timer);
  }, [inView, target]);

  return (
    <span ref={ref}>
      {value}
      {suffix}
    </span>
  );
}

export default function ShowcaseHome({
  cases,
  configured,
  loadError,
  helplineDisplay,
}: ShowcaseHomeProps) {
  const [greetingIdx, setGreetingIdx] = useState(0);
  const [demoStepIdx, setDemoStepIdx] = useState(0);
  const [showMoreProblem, setShowMoreProblem] = useState(false);
  const collageRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: collageRef,
    offset: ["start end", "end start"],
  });
  const parallaxY = useTransform(scrollYProgress, [0, 1], [18, -18]);

  useEffect(() => {
    const gTimer = setInterval(() => {
      setGreetingIdx((i) => (i + 1) % GREETINGS.length);
    }, 2600);
    const dTimer = setInterval(() => {
      setDemoStepIdx((i) => (i + 1) % DEMO_STEPS.length);
    }, 2800);
    return () => {
      clearInterval(gTimer);
      clearInterval(dTimer);
    };
  }, []);

  const currentGreeting = GREETINGS[greetingIdx];

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen overflow-x-hidden bg-[#FAF8F3] text-[#14221A]">
        {/* Top Nav */}
        <nav className="sticky top-0 z-30 border-b border-[#E5DFD3] bg-[#FAF8F3]/95 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-5 sm:py-3.5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#14532D] text-xs font-extrabold tracking-tight text-white">
                IA
              </span>
              <span className="text-sm font-extrabold uppercase tracking-wider text-[#14221A]">
                India Agent
              </span>
              <span className="hidden rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900 sm:inline-block">
                AI सहायक
              </span>
            </div>
            <div className="flex items-center gap-4 text-xs font-semibold uppercase tracking-wider text-[#4B5B52]">
              <a href="#problem" className="hidden hover:text-[#14532D] sm:inline">
                Why Voice
              </a>
              <a href="#how-it-works" className="hidden hover:text-[#14532D] sm:inline">
                How It Works
              </a>
              <a href="#cases" className="hidden hover:text-[#14532D] sm:inline">
                Cases
              </a>
              <Link
                href="/case/demo"
                className="inline-flex min-h-[44px] items-center rounded-full bg-[#14532D] px-4 py-2 text-xs font-semibold normal-case tracking-normal text-white transition hover:bg-[#0F3D21]"
              >
                Open live case →
              </Link>
            </div>
          </div>
        </nav>

        {/* 1. HERO */}
        <header className="relative overflow-hidden bg-[#0F2417] text-white">
          <video
            autoPlay
            loop
            muted
            playsInline
            poster="/media/farmer.webp"
            className="absolute inset-0 h-full w-full object-cover object-[50%_25%] opacity-50"
          >
            <source src="/media/hero-rural-india.mp4" type="video/mp4" />
          </video>
          <div
            className="absolute inset-0 bg-gradient-to-r from-[#0B1D12]/95 via-[#0F291A]/85 to-[#0B1D12]/60"
            aria-hidden="true"
          />

          <div className="relative mx-auto max-w-6xl px-4 py-10 sm:px-5 sm:py-24">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-black/35 px-3 py-1 text-xs font-semibold backdrop-blur-sm">
                <span className="text-amber-300">India Agent · AI सहायक</span>
                <span className="text-white/30">|</span>
                <AnimatePresence mode="wait">
                  <motion.span
                    key={currentGreeting.text}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.25 }}
                    className="text-white"
                  >
                    {currentGreeting.text} ({currentGreeting.script})
                  </motion.span>
                </AnimatePresence>
              </div>

              <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:mt-5 sm:text-6xl">
                India Agent handles your sarkari kaam,{" "}
                <span className="text-amber-400">over a phone call.</span>
              </h1>

              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-emerald-50/90 sm:mt-4 sm:text-lg">
                <strong className="font-bold text-white">
                  No apps. No forms.
                </strong>{" "}
                <span className="hidden sm:inline">
                  It listens in your language, finds what&apos;s blocking you,
                  checks your documents, and calls you back until it&apos;s
                  sorted.
                </span>
                <span className="sm:hidden">
                  Listens in your language, checks documents, and calls back
                  until it&apos;s sorted.
                </span>
              </p>

              {/* Big CTA Card */}
              <div className="mt-6 rounded-2xl border border-white/20 bg-[#14532D]/95 p-4 shadow-xl backdrop-blur-md sm:mt-8 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                      Talk to it yourself, in your language
                    </p>
                    <a
                      href="tel:+917965861655"
                      className="mt-1 inline-flex min-h-[44px] items-center gap-2.5 text-xl font-extrabold tracking-tight text-white hover:text-amber-200 sm:text-3xl"
                    >
                      <PhoneCall className="h-5 w-5 shrink-0 text-amber-400 sm:h-6 sm:w-6" />
                      Call India Agent: {helplineDisplay}
                    </a>
                  </div>

                  {/* Live Voice Waveform */}
                  <div
                    className="flex h-11 items-center gap-1.5 rounded-xl bg-black/25 px-3.5"
                    aria-hidden="true"
                  >
                    {[14, 26, 18, 32, 22, 28, 16].map((h, i) => (
                      <motion.span
                        key={i}
                        className="w-1 rounded-full bg-amber-400"
                        animate={{ height: [h * 0.4, h, h * 0.45] }}
                        transition={{
                          duration: 1.05,
                          repeat: Infinity,
                          delay: i * 0.11,
                          ease: "easeInOut",
                        }}
                      />
                    ))}
                  </div>
                </div>

                <div className="mt-4 border-t border-white/15 pt-4">
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-100">
                    <Mic className="h-3.5 w-3.5 text-amber-300" />
                    Try saying:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {[
                      "\"What can you help me with?\"",
                      "\"PAN card ke liye kaunse documents chahiye?\"",
                      "\"Mera PM Kisan ka paisa nahi aaya.\"",
                    ].map((phrase) => (
                      <span
                        key={phrase}
                        className="rounded-full border border-white/15 bg-black/25 px-3.5 py-1.5 text-xs font-medium text-white"
                      >
                        {phrase}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl space-y-14 px-4 py-10 sm:space-y-20 sm:px-5 sm:py-14">
          {/* 2. THE PROBLEM */}
          <section id="problem" className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-6">
              <p className="text-xs font-bold uppercase tracking-wider text-[#D97706]">
                The Problem · ज़मीनी हक़ीक़त
              </p>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-[#14221A] sm:text-4xl">
                350 million Indians can&apos;t use an app. Every one of them can
                make a phone call.
              </h2>

              <div className="mt-5 space-y-3">
                {PAIN_POINTS.map((p, idx) => (
                  <div
                    key={p.num}
                    className={`flex gap-3.5 rounded-xl border border-[#E5DFD3] bg-white p-3.5 sm:p-4 ${
                      idx > 0 && !showMoreProblem ? "hidden sm:flex" : "flex"
                    }`}
                  >
                    <span className="mt-0.5 text-xs font-extrabold text-[#D97706]">
                      {p.num}
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-[#14221A]">
                        {p.title}
                      </h3>
                      <p className="mt-0.5 text-xs leading-relaxed text-[#4B5B52]">
                        {p.desc}
                      </p>
                    </div>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => setShowMoreProblem((v) => !v)}
                  className="inline-flex min-h-[44px] items-center text-xs font-semibold text-[#14532D] underline sm:hidden"
                >
                  {showMoreProblem ? "Show less" : "Read more (2 more challenges)"}
                </button>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-[#E5DFD3] bg-[#FFFDF9] p-4">
                  <p className="text-3xl font-extrabold text-[#14532D]">
                    ~<CountUpStat target={350} suffix="M" />
                  </p>
                  <p className="mt-0.5 text-xs text-[#4B5B52]">
                    Indians use keypad feature phones
                  </p>
                  <a
                    href="https://www.counterpointresearch.com/insights/india-feature-phone-market/"
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1.5 inline-block text-[11px] font-semibold text-[#14532D] underline"
                  >
                    Counterpoint Research →
                  </a>
                </div>
                <div className="rounded-xl border border-[#E5DFD3] bg-[#FFFDF9] p-4">
                  <p className="text-lg font-extrabold text-[#D97706]">
                    KaiOS WhatsApp ended
                  </p>
                  <p className="mt-0.5 text-xs text-[#4B5B52]">
                    Voice calls are the only channel on JioPhone &amp; keypad phones
                  </p>
                  <a
                    href="https://faq.whatsapp.com/1150261202542208"
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1.5 inline-block text-[11px] font-semibold text-[#14532D] underline"
                  >
                    WhatsApp Help Center →
                  </a>
                </div>
              </div>
            </div>

            {/* Capsule Photo Collage (Voices United inspired) with parallax */}
            <div ref={collageRef} className="lg:col-span-6">
              <motion.div
                style={{ y: parallaxY }}
                className="grid grid-cols-3 gap-2.5 sm:gap-4"
              >
                <div className="mt-4 overflow-hidden rounded-[999px] border border-[#E5DFD3] bg-white shadow-sm sm:mt-8">
                  <motion.img
                    src="/media/village-woman.webp"
                    alt="Rural Indian woman in village"
                    className="h-44 w-full object-cover object-[50%_20%] sm:h-80"
                    whileHover={{ scale: 1.05 }}
                    transition={{ duration: 0.6 }}
                  />
                </div>
                <div className="overflow-hidden rounded-[999px] border-2 border-[#D97706] bg-white shadow-md">
                  <motion.img
                    src="/media/phone-call.webp"
                    alt="Man on a phone call in rural India"
                    className="h-52 w-full object-cover object-[50%_15%] sm:h-96"
                    animate={{ scale: [1, 1.04, 1] }}
                    transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
                  />
                </div>
                <div className="mt-6 overflow-hidden rounded-[999px] border border-[#E5DFD3] bg-white shadow-sm sm:mt-12">
                  <motion.img
                    src="/media/village-shop.webp"
                    alt="Local rural shop and service counter"
                    className="h-40 w-full object-cover object-[50%_25%] sm:h-72"
                    whileHover={{ scale: 1.05 }}
                    transition={{ duration: 0.6 }}
                  />
                </div>
              </motion.div>
            </div>
          </section>

          {/* 3. HOW IT WORKS (5 illustrated steps with REAL photos) */}
          <section id="how-it-works">
            <div className="mb-6">
              <p className="text-xs font-bold uppercase tracking-wider text-[#D97706]">
                How It Works · यह कैसे काम करता है
              </p>
              <h2 className="mt-1 text-2xl font-extrabold text-[#14221A] sm:text-3xl">
                Five steps from phone call to problem solved
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {HOW_IT_WORKS.map((item, i) => (
                <motion.div
                  key={item.step}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.4, delay: i * 0.06 }}
                  className="group overflow-hidden rounded-2xl border border-[#E5DFD3] bg-white"
                >
                  <div className="relative h-44 overflow-hidden">
                    <img
                      src={item.image}
                      alt={item.alt}
                      className="h-full w-full object-cover object-[50%_20%] transition duration-700 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                    <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white">
                      <span className="rounded-full bg-[#D97706] px-2.5 py-0.5 text-[11px] font-bold">
                        {item.step}
                      </span>
                      <span className="text-xs font-medium text-white/90">
                        {item.hindi}
                      </span>
                    </div>
                  </div>
                  <div className="p-4">
                    <h3 className="text-base font-bold text-[#14221A]">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#4B5B52]">
                      {item.desc}
                    </p>
                  </div>
                </motion.div>
              ))}
            </div>
          </section>

          {/* 4. LIVE DEMO WALKTHROUGH (Ramesh Patil's story) */}
          <section className="rounded-2xl border border-[#E5DFD3] bg-white p-6 sm:p-8">
            <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <div className="mb-4 overflow-hidden rounded-xl border border-[#E5DFD3]">
                  <motion.img
                    src="/media/farmer.webp"
                    alt="Ramesh, a farmer in Maharashtra"
                    className="h-44 w-full object-cover object-[50%_20%]"
                    animate={{ scale: [1, 1.05, 1] }}
                    transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
                  />
                </div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#D97706]">
                  Ramesh&apos;s Story · रमेशची गोष्ट
                </p>
                <h2 className="mt-1 text-xl font-extrabold text-[#14221A] sm:text-2xl">
                  His ₹2,000 installment never arrived. One call found why.
                </h2>
                <p className="mt-2 hidden text-sm leading-relaxed text-[#4B5B52] sm:block">
                  Ramesh Patil from Wadgaon (Pune) didn&apos;t know why PM-KISAN
                  stopped. India Agent spoke with him in Marathi, checked his
                  bank passbook photo, caught{" "}
                  <strong>&ldquo;RAMESH P.&rdquo; ≠ &ldquo;Ramesh Patil&rdquo;</strong>,
                  and gave him exact steps for his bank branch.
                </p>

                <div className="mt-5 flex flex-wrap gap-3">
                  <Link
                    href="/case/demo"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#14532D] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0F3D21]"
                  >
                    Open the live case
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <a
                    href="/sample-bank-passbook.png"
                    download="sample-bank-passbook.png"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#14532D] bg-[#FAF8F3] px-5 py-2.5 text-sm font-semibold text-[#14532D] transition hover:bg-amber-50"
                  >
                    <Download className="h-4 w-4" />
                    Try the document check
                  </a>
                </div>
              </div>

              <div className="lg:col-span-7">
                <div className="space-y-2 rounded-xl border border-[#E5DFD3] bg-[#FAF8F3] p-4">
                  {DEMO_STEPS.map((s, idx) => {
                    const active = idx === demoStepIdx;
                    return (
                      <button
                        key={s.tag}
                        type="button"
                        onClick={() => setDemoStepIdx(idx)}
                        className={`flex w-full items-start gap-3 rounded-lg border px-3.5 py-2.5 text-left transition ${
                          active
                            ? "border-[#14532D] bg-white shadow-xs"
                            : "border-transparent bg-transparent opacity-65 hover:opacity-100"
                        }`}
                      >
                        <span
                          className={`mt-0.5 shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            active
                              ? "bg-[#14532D] text-white"
                              : "bg-[#E5DFD3] text-[#14221A]"
                          }`}
                        >
                          {s.tag}
                        </span>
                        <div>
                          <p className="text-sm font-bold text-[#14221A]">
                            {s.title}
                          </p>
                          <p className="text-xs text-[#4B5B52]">{s.detail}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* 5. WHAT IT HELPS WITH */}
          <section>
            <div className="mb-5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#D97706]">
                Playbooks &amp; Knowledge Base
              </p>
              <h2 className="mt-1 text-2xl font-extrabold text-[#14221A]">
                One caseworker. Growing library of playbooks.
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {PLAYBOOK_LIST.map((pb) => (
                <div
                  key={pb.id}
                  className={`rounded-xl border bg-white p-4 ${
                    pb.status === "live"
                      ? "border-[#14532D] ring-1 ring-[#14532D]/20"
                      : "border-[#E5DFD3]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-[#14221A]">
                        {pb.title}
                      </h3>
                      <p className="text-xs text-[#4B5B52]">{pb.hindiTitle}</p>
                    </div>
                    {pb.status === "live" ? (
                      <span className="shrink-0 rounded-full bg-[#14532D] px-2.5 py-0.5 text-xs font-semibold text-white">
                        Live
                      </span>
                    ) : (
                      <span className="shrink-0 rounded-full border border-[#E5DFD3] bg-[#FAF8F3] px-2.5 py-0.5 text-xs font-medium text-[#4B5B52]">
                        Coming soon
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#4B5B52]">
                    {pb.shortDescription}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-6 rounded-xl border border-[#E5DFD3] bg-white p-5">
              <div className="flex items-center gap-2">
                <FileCheck2 className="h-5 w-5 text-[#D97706]" />
                <h3 className="text-base font-bold text-[#14221A]">
                  Knows the documents for 18 common services
                </h3>
              </div>
              <p className="mt-1 text-xs text-[#4B5B52]">
                Backed by an official <code>.gov.in</code> knowledge base — ask
                on the phone what documents are needed for any of these:
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {KB_SERVICES.map((svc) => (
                  <span
                    key={svc}
                    className="rounded-full border border-[#E5DFD3] bg-[#FAF8F3] px-3 py-1 text-xs font-medium text-[#14221A]"
                  >
                    {svc}
                  </span>
                ))}
              </div>
            </div>
          </section>

          {/* 6. LANGUAGES */}
          <section className="rounded-2xl border border-[#E5DFD3] bg-[#FFFDF9] p-6 sm:p-8">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#D97706]">
              <Globe2 className="h-3.5 w-3.5" />
              Multilingual Voice · भाषाएँ
            </p>
            <h2 className="mt-1 text-2xl font-extrabold text-[#14221A]">
              Speak your language. Switch mid-call.
            </h2>
            <p className="mt-1 text-sm text-[#4B5B52]">
              Auto language detection powered by Sarvam Saaras &amp; Bulbul on
              Bolna.
            </p>

            <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
              {SUPPORTED_LANGUAGES.map((lang) => (
                <div
                  key={lang.name}
                  className="rounded-xl border border-[#E5DFD3] bg-white px-3 py-2.5 text-center"
                >
                  <p className="text-sm font-bold text-[#14532D]">
                    {lang.native}
                  </p>
                  <p className="text-xs text-[#4B5B52]">{lang.name}</p>
                </div>
              ))}
            </div>
          </section>

          {/* 7. TRACK YOUR CASE */}
          <section id="cases">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#D97706]">
                  Track Your Case · मामले
                </p>
                <h2 className="mt-1 text-2xl font-extrabold text-[#14221A]">
                  Live &amp; sample cases
                </h2>
              </div>
              <Link
                href="/case/demo"
                className="text-sm font-semibold text-[#14532D] hover:underline"
              >
                Open Live Demo Case →
              </Link>
            </div>

            {!configured ? (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-6 text-sm text-amber-950">
                Supabase environment variables missing.
              </div>
            ) : loadError ? (
              <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-900">
                Error loading cases: {loadError}
              </div>
            ) : cases.length === 0 ? (
              <div className="rounded-xl border border-[#E5DFD3] bg-white p-8 text-center text-sm text-[#4B5B52]">
                No cases yet. Call {helplineDisplay} to create one.
              </div>
            ) : (
              <div className="space-y-3">
                {cases.map((c) => {
                  const meta = CASE_STATUS_META[c.status] ?? CASE_STATUS_META.new;
                  const pb = getPlaybook(c.playbook);
                  const loc = [c.village, c.district, c.state]
                    .filter(Boolean)
                    .join(", ");
                  return (
                    <Link
                      key={c.id}
                      href={`/case/${c.id}`}
                      className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E5DFD3] bg-white px-5 py-4 transition hover:border-[#14532D]"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-base font-bold text-[#14221A]">
                            {c.farmer_name || "Unnamed Caller"}
                          </span>
                          <span className="rounded-md bg-[#FAF8F3] px-2 py-0.5 text-xs font-medium text-[#14532D]">
                            {pb.title}
                          </span>
                          {c.is_sample && (
                            <span className="rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-900">
                              Sample
                            </span>
                          )}
                          <span className="font-mono text-xs text-slate-400">
                            #{c.id}
                          </span>
                        </div>
                        <p className="mt-0.5 text-sm text-[#4B5B52]">
                          {loc || "Location pending"} ·{" "}
                          {maskPhone(c.farmer_phone)}
                        </p>
                        {c.issue_summary && (
                          <p className="mt-1 text-sm text-[#14221A]">
                            {c.issue_summary}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-3">
                        <span
                          className={`rounded-full border px-3 py-1 text-xs font-semibold ${meta.badgeClass}`}
                        >
                          {meta.label} / {meta.hindi}
                        </span>
                        <ArrowRight className="h-4 w-4 text-slate-400" />
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          {/* 8. SAFETY AND TRUST */}
          <section className="rounded-2xl border border-[#14532D]/20 bg-[#ECFDF5]/60 p-6 sm:p-8">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[#14532D]" />
              <h2 className="text-xl font-extrabold text-[#14221A]">
                Safety &amp; Trust · सुरक्षा
              </h2>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-[#14532D]/15 bg-white p-4">
                <Lock className="h-4 w-4 text-[#14532D]" />
                <p className="mt-2 text-sm font-bold text-[#14221A]">
                  Zero OTPs or full IDs
                </p>
                <p className="mt-1 text-xs text-[#4B5B52]">
                  Never asks for OTPs, full Aadhaar numbers, full bank account
                  numbers, or PINs.
                </p>
              </div>
              <div className="rounded-xl border border-[#14532D]/15 bg-white p-4">
                <AlertTriangle className="h-4 w-4 text-[#D97706]" />
                <p className="mt-2 text-sm font-bold text-[#14221A]">
                  Guides, never submits
                </p>
                <p className="mt-1 text-xs text-[#4B5B52]">
                  Diagnoses and explains next steps — never claims to access
                  portals or submit forms on your behalf.
                </p>
              </div>
              <div className="rounded-xl border border-[#14532D]/15 bg-white p-4">
                <CheckCircle2 className="h-4 w-4 text-[#14532D]" />
                <p className="mt-2 text-sm font-bold text-[#14221A]">
                  Not a government service
                </p>
                <p className="mt-1 text-xs text-[#4B5B52]">
                  Independent AI assistant (sahayak). Always confirm final fees
                  or dates at the CSC or official portal.
                </p>
              </div>
            </div>
          </section>

          {/* 9. BUILT WITH */}
          <section>
            <div className="mb-4 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#D97706]" />
              <h2 className="text-lg font-extrabold text-[#14221A]">
                Built with
              </h2>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
              {BUILT_WITH.map((tech) => (
                <div
                  key={tech.name}
                  className="rounded-xl border border-[#E5DFD3] bg-white p-3.5"
                >
                  <p className="text-sm font-bold text-[#14532D]">{tech.name}</p>
                  <p className="mt-0.5 text-xs text-[#4B5B52]">{tech.role}</p>
                </div>
              ))}
            </div>
          </section>
        </main>

        {/* 10. FOOTER */}
        <footer className="border-t border-[#E5DFD3] bg-[#FFFDF9] px-5 py-8 text-center text-xs text-[#4B5B52]">
          <p className="font-bold text-[#14221A]">
            A hackathon project for Scaler x Wispr Flow: India Runs on Voice.
          </p>
          <p className="mt-1">
            Not affiliated with any government body. Demo uses a fictional sample
            passbook image.
          </p>
          <p className="mt-3 text-[11px] text-[#4B5B52]/80">
            Photos &amp; video via{" "}
            <a
              href="https://www.pexels.com"
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              Pexels
            </a>
            : Atul Saini (video), Alex Jaison, Camerawala Pandit, Varun S Deepak,
            Aravind P.S, Mikhail Nilov, Vikram Aditya.
          </p>
        </footer>
      </div>
    </MotionConfig>
  );
}
