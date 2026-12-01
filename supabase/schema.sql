-- Private source tables are never granted to anon. Public passport consumers
-- can read only the safe projection in public_batches.
create table public.cooperatives (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  contact_phone text,
  region text not null,
  member_count integer not null check (member_count >= 0),
  exact_lat double precision,
  exact_lng double precision,
  created_at timestamptz not null default now()
);

create table public.batches (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  cooperative_id uuid not null references public.cooperatives (id) on delete cascade,
  status text not null check (status in ('in_progress', 'packed')),
  net_weight_kg numeric(10, 2) not null check (net_weight_kg >= 0),
  container_count integer not null check (container_count >= 0),
  grade text not null,
  region text not null,
  member_count integer not null check (member_count >= 0),
  trust_level text not null check (
    trust_level in ('self_declared', 'evidence_backed', 'verified')
  ),
  created_at timestamptz not null default now(),
  sync_status text not null default 'pending' check (
    sync_status in ('pending', 'syncing', 'synced', 'failed')
  )
);

create table public.stage_records (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.batches (id) on delete cascade,
  stage text not null,
  media_type text not null check (media_type in ('photo', 'audio')),
  local_media_id text,
  sha256 text,
  captured_at timestamptz not null,
  lat double precision,
  lng double precision,
  note text
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.batches (id) on delete cascade,
  document_type text not null,
  issuer text not null,
  issued_at date,
  expires_at date,
  storage_path text,
  created_at timestamptz not null default now()
);

create table public.enquiries (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.batches (id) on delete cascade,
  buyer_name text,
  buyer_contact text,
  message text not null,
  reply text check (reply in ('yes', 'no', 'call_me')),
  created_at timestamptz not null default now()
);

create table public.verifications (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.batches (id) on delete cascade,
  verifier_name text not null,
  status text not null check (status in ('pending', 'verified', 'rejected')),
  evidence_document_id uuid references public.documents (id) on delete set null,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.cooperatives enable row level security;
alter table public.batches enable row level security;
alter table public.stage_records enable row level security;
alter table public.documents enable row level security;
alter table public.enquiries enable row level security;
alter table public.verifications enable row level security;

create policy "Cooperative owners can read their own cooperative"
  on public.cooperatives for select to authenticated
  using (owner_id = (select auth.uid()));
create policy "Cooperative owners can create their own cooperative"
  on public.cooperatives for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "Cooperative owners can update their own cooperative"
  on public.cooperatives for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
create policy "Cooperative owners can delete their own cooperative"
  on public.cooperatives for delete to authenticated
  using (owner_id = (select auth.uid()));

create policy "Cooperative owners can manage their batches"
  on public.batches for all to authenticated
  using (
    exists (
      select 1
      from public.cooperatives c
      where c.id = batches.cooperative_id
        and c.owner_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.cooperatives c
      where c.id = batches.cooperative_id
        and c.owner_id = (select auth.uid())
    )
  );

create policy "Cooperative owners can manage their stage records"
  on public.stage_records for all to authenticated
  using (
    exists (
      select 1
      from public.batches b
      join public.cooperatives c on c.id = b.cooperative_id
      where b.id = stage_records.batch_id
        and c.owner_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.batches b
      join public.cooperatives c on c.id = b.cooperative_id
      where b.id = stage_records.batch_id
        and c.owner_id = (select auth.uid())
    )
  );

create policy "Cooperative owners can manage their documents"
  on public.documents for all to authenticated
  using (
    exists (
      select 1
      from public.batches b
      join public.cooperatives c on c.id = b.cooperative_id
      where b.id = documents.batch_id
        and c.owner_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.batches b
      join public.cooperatives c on c.id = b.cooperative_id
      where b.id = documents.batch_id
        and c.owner_id = (select auth.uid())
    )
  );

create policy "Cooperative owners can manage their enquiries"
  on public.enquiries for all to authenticated
  using (
    exists (
      select 1
      from public.batches b
      join public.cooperatives c on c.id = b.cooperative_id
      where b.id = enquiries.batch_id
        and c.owner_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.batches b
      join public.cooperatives c on c.id = b.cooperative_id
      where b.id = enquiries.batch_id
        and c.owner_id = (select auth.uid())
    )
  );

-- Verification records are written only by trusted server/service-role workflows.

-- This owner-executed view intentionally omits cooperative identities, contact
-- data, exact coordinates, free-form notes, media paths, and enquiry details.
-- Stage evidence exposes only non-location metadata; document metadata is
-- reduced to document types. Public readers receive no access to source tables.
create or replace view public.public_batches
with (security_barrier = true)
as
select
  b.code,
  b.region,
  b.grade,
  b.net_weight_kg as weight_kg,
  b.trust_level,
  coalesce(
    (
      select jsonb_agg(
        jsonb_build_object(
          'stage', sr.stage,
          'media_type', sr.media_type,
          'sha256', sr.sha256,
          'captured_at', sr.captured_at
        )
        order by sr.captured_at
      )
      from public.stage_records sr
      where sr.batch_id = b.id
    ),
    '[]'::jsonb
  ) as stage_records,
  coalesce(
    (
      select array_agg(distinct d.document_type order by d.document_type)
      from public.documents d
      where d.batch_id = b.id
    ),
    array[]::text[]
  ) as document_types
from public.batches b
where b.status = 'packed';

revoke all on public.cooperatives, public.batches, public.stage_records,
  public.documents, public.enquiries, public.verifications
  from public, anon;
revoke all on public.cooperatives, public.batches, public.stage_records,
  public.documents, public.enquiries, public.verifications
  from authenticated;
grant select, insert, update, delete on public.cooperatives, public.batches,
  public.stage_records, public.documents, public.enquiries, public.verifications
  to authenticated;
revoke all on public.public_batches from public, anon, authenticated;
grant select on public.public_batches to anon, authenticated;
