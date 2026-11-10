do $$
begin
  create type public.contract_status as enum ('draft', 'active', 'completed', 'cancelled');
exception
  when duplicate_object then null;
end
$$;

do $$
begin
  create type public.payment_status as enum ('pending', 'paid', 'bounced');
exception
  when duplicate_object then null;
end
$$;

create table if not exists public.project_contracts (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  proforma_number text not null default '',
  total_amount numeric(18, 0) not null check (total_amount >= 0),
  currency text not null default 'IRR' check (currency = 'IRR'),
  status public.contract_status not null default 'active',
  notes text not null default '',
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.payment_milestones (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null references public.project_contracts(id) on delete cascade,
  title text not null,
  amount numeric(18, 0) not null check (amount >= 0),
  percentage numeric(5, 2) check (percentage is null or (percentage >= 0 and percentage <= 100)),
  due_date date,
  paid_at date,
  status public.payment_status not null default 'pending',
  sayad_number text check (sayad_number is null or sayad_number ~ '^[0-9۰-۹٠-٩]{16}$'),
  check_number text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.site_daily_logs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  author_id uuid references auth.users(id) on delete set null default auth.uid(),
  work_date date not null default current_date,
  stage text not null check (stage in ('foundation', 'columns', 'arches', 'covering', 'utilities', 'other')),
  description text not null check (length(trim(description)) > 0),
  photo_paths text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists public.shipping_manifests (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  manifest_number text not null unique,
  bom_snapshot jsonb not null default '[]'::jsonb check (jsonb_typeof(bom_snapshot) = 'array'),
  known_weight_kg numeric(14, 2) check (known_weight_kg is null or known_weight_kg >= 0),
  unknown_weight_items text[] not null default '{}',
  flatbed_length_m numeric(4, 1) check (flatbed_length_m is null or flatbed_length_m in (12, 13.6)),
  flatbed_payload_kg numeric(10, 2) check (flatbed_payload_kg is null or flatbed_payload_kg > 0),
  flatbed_count integer check (flatbed_count is null or flatbed_count >= 0),
  khavar_payload_kg numeric(10, 2) check (khavar_payload_kg is null or khavar_payload_kg > 0),
  khavar_count integer check (khavar_count is null or khavar_count >= 0),
  driver_name text not null default '',
  destination text not null default '',
  notes text not null default '',
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index if not exists project_contracts_project_created_idx
  on public.project_contracts (project_id, created_at desc);
create index if not exists payment_milestones_due_date_idx
  on public.payment_milestones (due_date) where status = 'pending';
create index if not exists payment_milestones_contract_idx
  on public.payment_milestones (contract_id, due_date);
create index if not exists site_daily_logs_project_date_idx
  on public.site_daily_logs (project_id, work_date desc);
create index if not exists shipping_manifests_project_created_idx
  on public.shipping_manifests (project_id, created_at desc);

alter table public.project_contracts enable row level security;
alter table public.payment_milestones enable row level security;
alter table public.site_daily_logs enable row level security;
alter table public.shipping_manifests enable row level security;

drop policy if exists project_contracts_finance_read on public.project_contracts;
create policy project_contracts_finance_read on public.project_contracts
  for select to authenticated
  using (public.has_any_app_role(auth.uid(), array['admin', 'sales']::public.app_role[]));
drop policy if exists project_contracts_finance_write on public.project_contracts;
create policy project_contracts_finance_write on public.project_contracts
  for all to authenticated
  using (public.has_any_app_role(auth.uid(), array['admin', 'sales']::public.app_role[]))
  with check (public.has_any_app_role(auth.uid(), array['admin', 'sales']::public.app_role[]));

drop policy if exists payment_milestones_finance_read on public.payment_milestones;
create policy payment_milestones_finance_read on public.payment_milestones
  for select to authenticated
  using (
    exists (
      select 1 from public.project_contracts c
      where c.id = contract_id
        and public.has_any_app_role(auth.uid(), array['admin', 'sales']::public.app_role[])
    )
  );
drop policy if exists payment_milestones_finance_write on public.payment_milestones;
create policy payment_milestones_finance_write on public.payment_milestones
  for all to authenticated
  using (
    exists (
      select 1 from public.project_contracts c
      where c.id = contract_id
        and public.has_any_app_role(auth.uid(), array['admin', 'sales']::public.app_role[])
    )
  )
  with check (
    exists (
      select 1 from public.project_contracts c
      where c.id = contract_id
        and public.has_any_app_role(auth.uid(), array['admin', 'sales']::public.app_role[])
    )
  );

drop policy if exists site_daily_logs_staff_read on public.site_daily_logs;
create policy site_daily_logs_staff_read on public.site_daily_logs
  for select to authenticated
  using (public.has_any_app_role(auth.uid(), array['admin', 'sales', 'engineering', 'factory']::public.app_role[]));
drop policy if exists site_daily_logs_field_write on public.site_daily_logs;
create policy site_daily_logs_field_write on public.site_daily_logs
  for insert to authenticated
  with check (public.has_any_app_role(auth.uid(), array['admin', 'engineering', 'factory']::public.app_role[]));
drop policy if exists site_daily_logs_author_update on public.site_daily_logs;
create policy site_daily_logs_author_update on public.site_daily_logs
  for update to authenticated
  using (author_id = auth.uid() or public.is_app_admin())
  with check (author_id = auth.uid() or public.is_app_admin());
drop policy if exists site_daily_logs_admin_delete on public.site_daily_logs;
create policy site_daily_logs_admin_delete on public.site_daily_logs
  for delete to authenticated
  using (public.is_app_admin());

drop policy if exists shipping_manifests_logistics_read on public.shipping_manifests;
create policy shipping_manifests_logistics_read on public.shipping_manifests
  for select to authenticated
  using (public.has_any_app_role(auth.uid(), array['admin', 'engineering', 'factory', 'procurement']::public.app_role[]));
drop policy if exists shipping_manifests_logistics_write on public.shipping_manifests;
create policy shipping_manifests_logistics_write on public.shipping_manifests
  for all to authenticated
  using (public.has_any_app_role(auth.uid(), array['admin', 'factory', 'procurement']::public.app_role[]))
  with check (public.has_any_app_role(auth.uid(), array['admin', 'factory', 'procurement']::public.app_role[]));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-log-photos', 'site-log-photos', false, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists site_log_photos_read on storage.objects;
create policy site_log_photos_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'site-log-photos'
    and exists (
      select 1 from public.site_daily_logs l
      where l.photo_paths @> array[name]
        and public.has_any_app_role(auth.uid(), array['admin', 'sales', 'engineering', 'factory']::public.app_role[])
    )
  );
drop policy if exists site_log_photos_upload on storage.objects;
create policy site_log_photos_upload on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'site-log-photos'
    and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    and exists (
      select 1 from public.site_daily_logs l
      where l.id::text = (storage.foldername(name))[2]
        and l.project_id::text = (storage.foldername(name))[1]
        and l.author_id = auth.uid()
    )
  );
drop policy if exists site_log_photos_author_update on storage.objects;
create policy site_log_photos_author_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'site-log-photos'
    and exists (
      select 1 from public.site_daily_logs l
      where l.photo_paths @> array[name]
        and (l.author_id = auth.uid() or public.is_app_admin())
    )
  )
  with check (
    bucket_id = 'site-log-photos'
    and exists (
      select 1 from public.site_daily_logs l
      where l.photo_paths @> array[name]
        and (l.author_id = auth.uid() or public.is_app_admin())
    )
  );
drop policy if exists site_log_photos_author_delete on storage.objects;
create policy site_log_photos_author_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'site-log-photos'
    and exists (
      select 1 from public.site_daily_logs l
      where l.photo_paths @> array[name]
        and (l.author_id = auth.uid() or public.is_app_admin())
    )
  );
