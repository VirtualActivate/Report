-- Run this once in the Supabase SQL editor (Project > SQL Editor > New query)
-- after creating your Supabase project. This creates all tables this app needs.

create table if not exists projects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text not null default 'PRJ',
  pm_email text not null default '',
  director_email text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists spaces (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  site_area text not null default '-',
  level text not null default '-',
  zone text not null default '-',
  space_id text not null,
  unit_type text not null default 'Unspecified',
  created_at timestamptz not null default now()
);

create table if not exists foremen (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  trades text[] not null default '{}',
  project_ids uuid[] not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists subcontractors (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  trades text[] not null default '{}',
  project_ids uuid[] not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists entries (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  entry_date date not null,
  company_type text not null,
  company_id text,
  company_name text not null,
  foreman_name text not null default '',
  trade text not null,
  space_id uuid not null references spaces(id) on delete cascade,
  space_label text not null,
  stage text not null,
  manpower integer not null default 0,
  completed text not null default 'No',
  activity text not null default '',
  remarks text not null default '',
  created_by text not null default '',
  updated_by text not null default '',
  updated_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_spaces_project on spaces(project_id);
create index if not exists idx_entries_project on entries(project_id);
create index if not exists idx_entries_date on entries(entry_date);
create index if not exists idx_entries_space on entries(space_id);

-- Material consumption rates, filled in by the estimation team: how much of
-- a given material is needed per apartment of a given type, for a given
-- trade + stage. One row per (apartment_type, trade, stage, material).
-- This is what drives the materials forecast — total remaining demand is
-- calculated as sum(quantity_per_unit) across every apartment of that type
-- that hasn't reached that trade/stage yet.
create table if not exists material_rates (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  apartment_type text not null,
  trade text not null,
  stage text not null,
  material_name text not null,
  unit text not null default 'pcs',
  quantity_per_unit numeric not null default 0,
  created_at timestamptz not null default now()
);

-- Planned/actual delivery records per material. planned_date can be entered
-- manually or come from the system's auto-suggested date (based on
-- consumption pace); status lets you track whether it actually arrived.
create table if not exists material_deliveries (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  material_name text not null,
  trade text not null,
  stage text not null,
  planned_date date,
  quantity numeric not null default 0,
  unit text not null default 'pcs',
  status text not null default 'Planned',
  notes text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_material_rates_project on material_rates(project_id);
create index if not exists idx_material_deliveries_project on material_deliveries(project_id);

-- Per-space material takeoff: the real estimated quantity for ONE specific
-- space (not an average per apartment type). Filled in by the estimation
-- team at the start of the project, by floor/zone/space, separated by
-- trade since different estimators own different trades. Where a row
-- exists here for a given (space, trade, stage, material), it takes
-- priority over material_rates for that space in the forecast; where it
-- doesn't exist yet, material_rates is used as a fallback so the forecast
-- still works while the full takeoff is still being entered.
create table if not exists material_takeoff (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  space_id uuid not null references spaces(id) on delete cascade,
  trade text not null,
  stage text not null,
  material_name text not null,
  unit text not null default 'pcs',
  quantity numeric not null default 0,
  created_by text not null default '',
  created_at timestamptz not null default now()
);

-- Site store stock movements: a log, not a single running total, so stock
-- history is auditable. Current stock for a material = sum of
-- quantity_change for that material. Positive = stock received,
-- negative = stock issued/consumed/damaged etc.
create table if not exists material_stock_log (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  material_name text not null,
  unit text not null default 'pcs',
  log_date date not null,
  quantity_change numeric not null default 0,
  reference text not null default '',
  notes text not null default '',
  created_by text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_material_takeoff_project on material_takeoff(project_id);
create index if not exists idx_material_takeoff_space on material_takeoff(space_id);
create index if not exists idx_material_stock_log_project on material_stock_log(project_id);

alter table material_rates disable row level security;
alter table material_deliveries disable row level security;
alter table material_takeoff disable row level security;
alter table material_stock_log disable row level security;

-- Row Level Security: disabled for this internal tool since access is controlled
-- by keeping the URL private (no login), per your setup. If you later add auth,
-- enable RLS and add policies here.
alter table projects disable row level security;
alter table spaces disable row level security;
alter table foremen disable row level security;
alter table subcontractors disable row level security;
alter table entries disable row level security;

-- Seed data: your 4 projects and Mirdif's subcontractor list, so the app
-- has the same starting point as the prototype you tested.
insert into projects (name, code) values
  ('Mirdif Al Asayel Avenue', 'MIRDIF'),
  ('RAK Danah Bay - Hotel Tower', 'DANAH-HOTEL'),
  ('RAK Danah Bay - Residential Tower', 'DANAH-RES'),
  ('Jebel Ali Village', 'JAV')
on conflict do nothing;

insert into subcontractors (name, trades, project_ids)
select 'GECO', array['Fire'], array[id] from projects where code = 'MIRDIF'
union all
select 'Zunaid', array['Plumbing'], array[id] from projects where code = 'MIRDIF'
union all
select 'Al Asas', array['Plumbing','Electrical'], array[id] from projects where code = 'MIRDIF'
union all
select 'Tangasi', array['Plumbing','Electrical'], array[id] from projects where code = 'MIRDIF'
union all
select 'Voltek', array['Electrical'], array[id] from projects where code = 'MIRDIF'
union all
select 'Union Metal', array['Chilled Water'], array[id] from projects where code = 'MIRDIF'
union all
select 'Dar Al Hayat', array['Duct'], array[id] from projects where code = 'MIRDIF'
union all
select 'RealAst', array['Electrical'], array[id] from projects where code = 'MIRDIF'
union all
select 'RAM Technical', array['Electrical'], array[id] from projects where code = 'MIRDIF'
union all
select 'Kul Al Waqt', array['Ducting'], array[id] from projects where code = 'MIRDIF';

-- ---------------------------------------------------------------
-- Migration: if you already ran this schema before the missing-report
-- alert feature was added, run just this block instead of the whole file
-- (running it on a fresh database is also safe, it's a no-op there).
-- ---------------------------------------------------------------
alter table projects add column if not exists pm_email text not null default '';
alter table projects add column if not exists director_email text not null default '';

-- ---------------------------------------------------------------
-- Migration: if you already ran this schema before the materials forecast
-- module was added, run just this block (safe to run on a fresh database too).
-- ---------------------------------------------------------------
create table if not exists material_rates (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  apartment_type text not null,
  trade text not null,
  stage text not null,
  material_name text not null,
  unit text not null default 'pcs',
  quantity_per_unit numeric not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists material_deliveries (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  material_name text not null,
  trade text not null,
  stage text not null,
  planned_date date,
  quantity numeric not null default 0,
  unit text not null default 'pcs',
  status text not null default 'Planned',
  notes text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_material_rates_project on material_rates(project_id);
create index if not exists idx_material_deliveries_project on material_deliveries(project_id);
alter table material_rates disable row level security;
alter table material_deliveries disable row level security;
alter table spaces add column if not exists unit_type text not null default 'Unspecified';

-- ---------------------------------------------------------------
-- Migration: if you already ran this schema before the procurement hub
-- (per-space takeoff + site stock) was added, run just this block
-- (safe to run on a fresh database too).
-- ---------------------------------------------------------------
create table if not exists material_takeoff (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  space_id uuid not null references spaces(id) on delete cascade,
  trade text not null,
  stage text not null,
  material_name text not null,
  unit text not null default 'pcs',
  quantity numeric not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists material_stock_log (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  material_name text not null,
  unit text not null default 'pcs',
  log_date date not null,
  quantity_change numeric not null default 0,
  reference text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_material_takeoff_project on material_takeoff(project_id);
create index if not exists idx_material_takeoff_space on material_takeoff(space_id);
create index if not exists idx_material_stock_log_project on material_stock_log(project_id);
alter table material_takeoff disable row level security;
alter table material_stock_log disable row level security;

-- ---------------------------------------------------------------
-- Migration: if you already ran this schema before the audit trail /
-- inline-edit feature was added, run just this block (safe to run on a
-- fresh database too).
-- ---------------------------------------------------------------
alter table entries add column if not exists created_by text not null default '';
alter table entries add column if not exists updated_by text not null default '';
alter table entries add column if not exists updated_at timestamptz;
alter table material_takeoff add column if not exists created_by text not null default '';
alter table material_stock_log add column if not exists created_by text not null default '';

-- ---------------------------------------------------------------
-- Benchmark rate library: the reference/ceiling rate for each scope
-- item on a project. Set at project start (or when a market reference
-- quote like RAMM is received). Used to flag when any contractor rate
-- entered later exceeds it.
--
-- space_category covers both flat types and common area types:
--   Flat types:  Studio / 1 BHK / 2 BHK / 3 BHK / 4 BHK / Penthouse
--   Common areas: Corridor / Electrical Room / Basement / Shaft / Roof /
--                 External / Common Area (any free-text label)
--
-- unit is the pricing unit for that scope item:
--   Per Flat / Per Metre / Per Room / Per Pcs / Per Running Metre / etc.
--
-- One row per (project, trade, space_category, scope_item).
-- ---------------------------------------------------------------
create table if not exists benchmark_rates (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  trade text not null,
  space_category text not null,
  scope_item text not null,
  unit text not null default 'Per Flat',
  benchmark_rate numeric not null default 0,
  source text not null default '',
  notes text not null default '',
  created_by text not null default '',
  created_at timestamptz not null default now()
);

-- Contractor rates entered against a scope item (from a quote or awarded
-- LPO). Compared against benchmark_rates to compute variance and fire
-- alerts when a contractor rate exceeds the benchmark.
create table if not exists contractor_rates (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  benchmark_rate_id uuid references benchmark_rates(id) on delete set null,
  trade text not null,
  space_category text not null,
  scope_item text not null,
  unit text not null default 'Per Flat',
  contractor_name text not null,
  quoted_rate numeric not null default 0,
  awarded boolean not null default false,
  quote_ref text not null default '',
  quote_date date,
  notes text not null default '',
  created_by text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_benchmark_rates_project on benchmark_rates(project_id);
create index if not exists idx_contractor_rates_project on contractor_rates(project_id);
create index if not exists idx_contractor_rates_benchmark on contractor_rates(benchmark_rate_id);
alter table benchmark_rates disable row level security;
alter table contractor_rates disable row level security;

-- ---------------------------------------------------------------
-- Required for Supabase projects created after ~April 2026: new projects
-- increasingly default to NOT exposing public-schema tables to the Data
-- API (the REST/GraphQL layer that supabase-js calls) unless explicitly
-- granted. RLS is a separate layer from this — disabling RLS (above) does
-- NOT grant API access by itself anymore. Without the grant below, every
-- read/write from this app will fail with "permission denied for table"
-- even though RLS is off. Safe to run on older projects too (where tables
-- were already exposed by default) — this grant is simply redundant
-- there, not harmful. Using ALL TABLES IN SCHEMA rather than naming each
-- table means this line doesn't need updating if a future schema change
-- adds more tables.
-- ---------------------------------------------------------------
grant select, insert, update, delete on all tables in schema public to anon, authenticated;

-- Covers any new table this schema adds in future updates, automatically.
alter default privileges in schema public
  grant select, insert, update, delete on tables to anon, authenticated;
