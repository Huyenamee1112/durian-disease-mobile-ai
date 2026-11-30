create table if not exists public.diagnosis_history (
  id uuid primary key,
  predicted_label text not null,
  disease_name text not null,
  confidence double precision not null,
  model_name text not null,
  image_path text,
  created_at timestamptz not null default now()
);

alter table public.diagnosis_history enable row level security;

-- Apply once to an existing database to store the optional sender name.
alter table public.diagnosis_history add column if not exists user_name text;

-- Anonymous visitor/session metadata, not authentication credentials.
alter table public.diagnosis_history add column if not exists visitor_id uuid;
alter table public.diagnosis_history add column if not exists usage_session_id uuid;
create index if not exists diagnosis_history_visitor_idx on public.diagnosis_history (visitor_id);
create index if not exists diagnosis_history_session_idx on public.diagnosis_history (usage_session_id);
