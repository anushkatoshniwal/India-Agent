-- India Agent — Supabase Schema, RLS, Realtime, Storage & Demo Seed
-- Run this entire script in the Supabase SQL Editor.

-- 1. Tables
create table if not exists public.cases (
  id text primary key default gen_random_uuid()::text,
  playbook text not null default 'pm_kisan' check (
    playbook in (
      'pm_kisan',
      'ration_card',
      'ayushman_bharat',
      'income_caste_cert',
      'land_records',
      'pension'
    )
  ),
  is_sample boolean not null default false,
  farmer_name text,
  farmer_phone text,
  family_whatsapp text,
  village text,
  district text,
  state text,
  language text not null default 'hi',
  issue_summary text,
  status_message_reported text,
  mobile_linked_to_aadhaar boolean,
  likely_causes jsonb not null default '[]'::jsonb,
  action_plan jsonb not null default '[]'::jsonb,
  status text not null default 'new' check (
    status in (
      'new',
      'diagnosing',
      'docs_requested',
      'docs_checked',
      'action_plan_sent',
      'follow_up_done',
      'resolved'
    )
  ),
  created_at timestamptz not null default now(),
  followup_due_at timestamptz
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  case_id text not null references public.cases(id) on delete cascade,
  type text not null check (
    type in (
      'call_started',
      'answer',
      'whatsapp_sent',
      'whatsapp_received',
      'doc_checked',
      'mismatch',
      'plan_sent',
      'followup_call',
      'note'
    )
  ),
  text text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  case_id text not null references public.cases(id) on delete cascade,
  kind text not null default 'bank_passbook' check (kind in ('bank_passbook')),
  image_url text,
  extracted jsonb not null default '{}'::jsonb,
  mismatch boolean not null default false,
  mismatch_detail text,
  created_at timestamptz not null default now()
);

create index if not exists idx_cases_farmer_phone on public.cases(farmer_phone);
create index if not exists idx_events_case_created on public.events(case_id, created_at asc);
create index if not exists idx_documents_case_created on public.documents(case_id, created_at desc);

-- 2. Row Level Security (read-only for public/publishable keys; writes use secret key server-side)
grant usage on schema public to anon, authenticated, service_role;
grant select on public.cases, public.events, public.documents to anon, authenticated;
grant all on public.cases, public.events, public.documents to service_role;

alter table public.cases enable row level security;
alter table public.events enable row level security;
alter table public.documents enable row level security;

drop policy if exists "Public read cases" on public.cases;
create policy "Public read cases"
  on public.cases for select
  to anon, authenticated
  using (true);

drop policy if exists "Public read events" on public.events;
create policy "Public read events"
  on public.events for select
  to anon, authenticated
  using (true);

drop policy if exists "Public read documents" on public.documents;
create policy "Public read documents"
  on public.documents for select
  to anon, authenticated
  using (true);

-- 3. Enable Realtime on all 3 tables
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'cases'
  ) then
    alter publication supabase_realtime add table public.cases;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'events'
  ) then
    alter publication supabase_realtime add table public.events;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'documents'
  ) then
    alter publication supabase_realtime add table public.documents;
  end if;
end $$;

-- 4. Private Storage Bucket for Phase 2 passbook images
insert into storage.buckets (id, name, public)
values ('documents', 'documents', false)
on conflict (id) do nothing;

-- 5. Seed demo case at /case/demo
insert into public.cases (
  id,
  farmer_name,
  farmer_phone,
  family_whatsapp,
  village,
  district,
  state,
  language,
  issue_summary,
  status_message_reported,
  mobile_linked_to_aadhaar,
  likely_causes,
  action_plan,
  status,
  followup_due_at
) values (
  'demo',
  'Ramesh Patil',
  '+910000000000', -- Set your own E.164 phone number for live call testing
  '+910000000000', -- Set your own E.164 WhatsApp/family number for testing
  'Wadgaon',
  'Pune',
  'Maharashtra',
  'marathi',
  'PM-KISAN ₹2,000 installment not received',
  'Not checked / unknown',
  true,
  '[
    {"label": "eKYC status", "status": "uncertain", "detail": "Mobile is linked to Aadhaar — OTP eKYC can be checked/completed on PM-KISAN portal."},
    {"label": "Name mismatch (Aadhaar vs Bank/PM-KISAN)", "status": "warning", "detail": "Waiting for bank passbook photo to verify name spelling against Aadhaar (Ramesh Patil)."},
    {"label": "Aadhaar-bank seeding (NPCI)", "status": "uncertain", "detail": "Please confirm at the home bank branch if Aadhaar is seeded for DBT."}
  ]'::jsonb,
  '[
    "Keep Aadhaar card and bank passbook ready.",
    "Verify whether name on bank passbook matches Aadhaar exactly (Ramesh Patil).",
    "If mobile is linked to Aadhaar, complete OTP eKYC on the PM-KISAN portal with a family member."
  ]'::jsonb,
  'diagnosing',
  now() + interval '7 days'
)
on conflict (id) do nothing;

insert into public.events (id, case_id, type, text)
values
  ('00000000-0000-4000-8000-000000000001', 'demo', 'call_started', 'Inbound Marathi voice call started from +91••••••0000.'),
  ('00000000-0000-4000-8000-000000000002', 'demo', 'answer', 'Farmer identified as Ramesh Patil (Wadgaon, Pune, Maharashtra). Reported PM-KISAN ₹2,000 installment not received.')
on conflict (id) do nothing;

-- 6. Seed 4 sample cases across different playbooks & stages
insert into public.cases (
  id, playbook, is_sample, farmer_name, farmer_phone, family_whatsapp,
  village, district, state, language, issue_summary, status_message_reported,
  mobile_linked_to_aadhaar, likely_causes, action_plan, status, followup_due_at
) values
(
  'sample-ration',
  'ration_card',
  true,
  'Sunita Devi',
  '+910000000001',
  '+910000000002',
  'Kursi',
  'Barabanki',
  'Uttar Pradesh',
  'hi',
  'Ration card member addition pending for 3 months',
  'Pending head-of-family eKYC',
  true,
  '[
    {"label": "Family member eKYC", "status": "warning", "detail": "New member Aadhaar eKYC not completed at Fair Price Shop."},
    {"label": "Aadhaar duplication check", "status": "uncertain", "detail": "Verify daughter-in-law name is deleted from previous family ration card."}
  ]'::jsonb,
  '[
    "Collect deletion slip / NOC from previous ration card if applicable.",
    "Visit the Fair Price Shop (Kotedar) or CSC for member Aadhaar eKYC."
  ]'::jsonb,
  'docs_requested',
  now() + interval '5 days'
),
(
  'sample-ayushman',
  'ayushman_bharat',
  true,
  'Mohan Lal',
  '+910000000003',
  '+910000000004',
  'Danta',
  'Sikar',
  'Rajasthan',
  'hi',
  'Ayushman Bharat Golden Card rejected due to name mismatch',
  'Name mismatch with SECC list',
  true,
  '[
    {"label": "SECC vs Aadhaar name mismatch", "status": "warning", "detail": "SECC record lists \"Mohan\" while Aadhaar lists \"Mohan Lal\"."},
    {"label": "Operator approval", "status": "uncertain", "detail": "Needs BIS 2.0 operator verification with ration card."}
  ]'::jsonb,
  '[
    "Carry Aadhaar card and Ration card to the nearest Ayushman Mitra / CSC.",
    "Submit Add-Member / Name-Correction request with ration card proof."
  ]'::jsonb,
  'action_plan_sent',
  now() + interval '7 days'
),
(
  'sample-income-cert',
  'income_caste_cert',
  true,
  'Priya Verma',
  '+910000000005',
  '+910000000006',
  'Belaganj',
  'Gaya',
  'Bihar',
  'hi',
  'Income certificate rejected for scholarship form',
  'Old self-declaration format uploaded',
  true,
  '[
    {"label": "Supporting declaration format", "status": "warning", "detail": "Uploaded declaration lacked current year signature."},
    {"label": "Aadhaar address match", "status": "ok", "detail": "Address on Aadhaar matches block office jurisdiction."}
  ]'::jsonb,
  '[
    "Fill the latest signed self-declaration form.",
    "Re-submit on RTPS portal or via nearest Vasudha Kendra / CSC."
  ]'::jsonb,
  'docs_checked',
  now() + interval '4 days'
),
(
  'sample-pension',
  'pension',
  true,
  'Kamla Bai',
  '+910000000007',
  '+910000000008',
  'Ashta',
  'Sehore',
  'Madhya Pradesh',
  'hi',
  'Widow pension stopped after bank branch merger',
  'Payment failed — invalid IFSC',
  false,
  '[
    {"label": "Bank IFSC change after merger", "status": "warning", "detail": "Old bank IFSC became inactive after branch merger."},
    {"label": "Annual verification (eKYC)", "status": "ok", "detail": "Life verification completed earlier this year."}
  ]'::jsonb,
  '[
    "Take updated bank passbook and Aadhaar to Janpad Panchayat / CSC.",
    "Update new IFSC and confirm Aadhaar DBT seeding at bank branch."
  ]'::jsonb,
  'follow_up_done',
  now() + interval '7 days'
)
on conflict (id) do nothing;

insert into public.events (id, case_id, type, text)
values
  ('00000000-0000-4000-8000-000000000101', 'sample-ration', 'call_started', 'Inbound Hindi call from +91••••••0001.'),
  ('00000000-0000-4000-8000-000000000102', 'sample-ration', 'whatsapp_sent', 'Requested photo of existing ration card & family Aadhaar on family WhatsApp.'),
  ('00000000-0000-4000-8000-000000000201', 'sample-ayushman', 'call_started', 'Inbound Hindi call from +91••••••0003.'),
  ('00000000-0000-4000-8000-000000000202', 'sample-ayushman', 'plan_sent', 'Sent Ayushman Mitra / CSC checklist to family WhatsApp.'),
  ('00000000-0000-4000-8000-000000000301', 'sample-income-cert', 'call_started', 'Inbound Hindi call from +91••••••0005.'),
  ('00000000-0000-4000-8000-000000000302', 'sample-income-cert', 'doc_checked', 'Checked rejection notice: old self-declaration format flagged.'),
  ('00000000-0000-4000-8000-000000000401', 'sample-pension', 'call_started', 'Inbound Hindi call from +91••••••0007.'),
  ('00000000-0000-4000-8000-000000000402', 'sample-pension', 'followup_call', 'Follow-up call completed: Kamla Bai confirmed she visited Janpad office to update IFSC.')
on conflict (id) do nothing;
