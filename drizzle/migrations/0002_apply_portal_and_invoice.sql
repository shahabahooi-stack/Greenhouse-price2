CREATE TABLE IF NOT EXISTS public.invoice_number_counters (
  invoice_year integer PRIMARY KEY CHECK (invoice_year BETWEEN 1300 AND 1600),
  last_number integer NOT NULL CHECK (last_number >= 0)
);
ALTER TABLE public.invoice_number_counters ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.invoice_number_counters FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.invoice_number_counters TO service_role;

CREATE OR REPLACE FUNCTION public.peek_invoice_number(p_year integer)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE next_number integer;
BEGIN
  IF p_year NOT BETWEEN 1300 AND 1600 THEN RAISE EXCEPTION 'Invalid Persian calendar year'; END IF;
  SELECT last_number + 1 INTO next_number FROM public.invoice_number_counters WHERE invoice_year = p_year;
  RETURN COALESCE(next_number, 1);
END; $$;

CREATE OR REPLACE FUNCTION public.allocate_invoice_number(p_year integer)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE allocated_number integer;
BEGIN
  IF p_year NOT BETWEEN 1300 AND 1600 THEN RAISE EXCEPTION 'Invalid Persian calendar year'; END IF;
  INSERT INTO public.invoice_number_counters (invoice_year, last_number) VALUES (p_year, 1)
  ON CONFLICT (invoice_year) DO UPDATE SET last_number = public.invoice_number_counters.last_number + 1
  RETURNING last_number INTO allocated_number;
  RETURN allocated_number;
END; $$;
REVOKE ALL ON FUNCTION public.peek_invoice_number(integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.allocate_invoice_number(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.peek_invoice_number(integer) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.allocate_invoice_number(integer) TO anon, authenticated;

do $$ begin
  create type public.app_role as enum ('admin', 'sales', 'engineering', 'factory', 'procurement');
exception when duplicate_object then null; end $$;

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  username text not null unique,
  display_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_format check (username = lower(username) and username ~ '^[a-z0-9._-]{3,40}$')
);
create table if not exists public.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  customer_name text not null,
  phone text not null default '',
  location text not null default '',
  crop text not null default '',
  area_sqm numeric(12, 2),
  status text not null default 'lead' check (status in ('lead', 'quoting', 'contracted', 'building', 'delivered', 'cancelled')),
  notes text not null default '',
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint projects_name_not_empty check (length(trim(name)) > 0),
  constraint projects_customer_not_empty check (length(trim(customer_name)) > 0),
  constraint projects_area_nonnegative check (area_sqm is null or area_sqm >= 0)
);
create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  actor_email text not null default '',
  action text not null,
  entity_type text not null,
  entity_id text not null default '',
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists projects_updated_at_idx on public.projects (updated_at desc);
create index if not exists activity_logs_created_at_idx on public.activity_logs (created_at desc);
create index if not exists activity_logs_actor_id_idx on public.activity_logs (actor_id);

grant select on public.profiles, public.user_roles, public.projects, public.activity_logs to authenticated;
grant insert, update, delete on public.projects to authenticated;
grant update on public.profiles to authenticated;
grant select, update, insert, delete on public.shared_prices to authenticated;
grant all on public.profiles, public.user_roles, public.projects, public.activity_logs to service_role;
revoke all on public.profiles, public.user_roles, public.projects, public.activity_logs from anon;

create or replace function public.has_any_app_role(p_user_id uuid, p_roles public.app_role[])
returns boolean language sql stable security definer set search_path = public, pg_temp set row_security = off as $$
  select exists (select 1 from public.user_roles where user_id = p_user_id and user_id = auth.uid() and role = any (p_roles));
$$;
create or replace function public.is_app_admin()
returns boolean language sql stable security definer set search_path = public, pg_temp set row_security = off as $$
  select public.has_any_app_role(auth.uid(), array['admin']::public.app_role[]);
$$;
revoke all on function public.has_any_app_role(uuid, public.app_role[]) from public, anon;
revoke all on function public.is_app_admin() from public, anon;
grant execute on function public.has_any_app_role(uuid, public.app_role[]) to authenticated, service_role;
grant execute on function public.is_app_admin() to authenticated, service_role;

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.projects enable row level security;
alter table public.activity_logs enable row level security;
alter table public.shared_prices enable row level security;

create policy profiles_read_self_or_admin on public.profiles for select to authenticated
  using (user_id = auth.uid() or public.is_app_admin());
create policy profiles_read_role_gate on public.profiles as restrictive for select to authenticated
  using (public.has_any_app_role(auth.uid(), array['admin','sales','engineering','factory','procurement']::public.app_role[]));

create policy user_roles_read_self_or_admin on public.user_roles for select to authenticated
  using (user_id = auth.uid() or public.is_app_admin());
create policy user_roles_admin_insert on public.user_roles for insert to authenticated with check (public.is_app_admin());
create policy user_roles_admin_update on public.user_roles for update to authenticated using (public.is_app_admin()) with check (public.is_app_admin());
create policy user_roles_admin_delete on public.user_roles for delete to authenticated using (public.is_app_admin());

create policy projects_role_read on public.projects for select to authenticated
  using (public.has_any_app_role(auth.uid(), array['admin','sales','engineering','factory','procurement']::public.app_role[]));
create policy projects_editor_write on public.projects for insert to authenticated
  with check (public.has_any_app_role(auth.uid(), array['admin','sales']::public.app_role[]));
create policy projects_editor_update on public.projects for update to authenticated
  using (public.has_any_app_role(auth.uid(), array['admin','sales']::public.app_role[]))
  with check (public.has_any_app_role(auth.uid(), array['admin','sales']::public.app_role[]));
create policy projects_admin_delete on public.projects for delete to authenticated using (public.is_app_admin());

create policy activity_logs_admin_read on public.activity_logs for select to authenticated using (public.is_app_admin());

drop policy if exists "insert company prices" on public.shared_prices;
drop policy if exists "read company prices" on public.shared_prices;
drop policy if exists "update company prices" on public.shared_prices;
create policy shared_prices_org_read on public.shared_prices for select to authenticated
  using (public.has_any_app_role(auth.uid(), array['admin','sales','engineering','factory','procurement']::public.app_role[]));
create policy shared_prices_admin_write on public.shared_prices for all to authenticated
  using (public.is_app_admin()) with check (public.is_app_admin());

create or replace function public.log_portal_project_change()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare project_row public.projects;
begin
  if tg_op = 'DELETE' then project_row := old; else project_row := new; end if;
  insert into public.activity_logs (actor_id, actor_email, action, entity_type, entity_id, details)
  values (auth.uid(), coalesce(auth.jwt() ->> 'email', ''), lower(tg_op), 'project', project_row.id::text,
    jsonb_build_object('name', project_row.name, 'status', project_row.status));
  if tg_op = 'DELETE' then return old; end if;
  return new;
end; $$;
drop trigger if exists projects_activity_log on public.projects;
create trigger projects_activity_log after insert or update or delete on public.projects
  for each row execute function public.log_portal_project_change();

create or replace function public.log_portal_price_change()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into public.activity_logs (actor_id, actor_email, action, entity_type, entity_id, details)
  values (auth.uid(), coalesce(auth.jwt() ->> 'email', ''), 'update', 'pricing', new.id,
    jsonb_build_object('prices_changed', new.prices is distinct from old.prices,
                       'timestamps_changed', new.timestamps is distinct from old.timestamps));
  return new;
end; $$;
drop trigger if exists shared_prices_activity_log on public.shared_prices;
create trigger shared_prices_activity_log after update on public.shared_prices
  for each row execute function public.log_portal_price_change();

insert into public.user_roles (user_id, role)
select id, 'admin' from auth.users where lower(email) = 'shahabahooi@gmail.com'
on conflict (user_id) do update set role = 'admin';
insert into public.profiles (user_id, email, username, display_name)
select id, email, 'shahab', 'شهاب الدین آهوئی' from auth.users where lower(email) = 'shahabahooi@gmail.com'
on conflict (user_id) do nothing;