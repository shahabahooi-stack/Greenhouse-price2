-- میز کار کامل: سازمان، نامه‌ها، ارجاع و زنجیره، کار، پیگیری، نتیجه، اعلان و لاگ فعالیت
-- این مهاجرت idempotent است و در صورت اجرای دوباره خطا نمی‌دهد.
-- توجه: بخش Storage/پیوست عمداً در این فایل نیست و در لاوابل تنظیم می‌شود.

-- ۱) واحدهای سازمانی -------------------------------------------------------
create table if not exists public.org_units (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text not null default '',
  parent_id uuid references public.org_units(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint org_units_name_not_empty check (length(trim(name)) > 0)
);
create index if not exists org_units_parent_idx on public.org_units (parent_id);

-- ۲) پرسنل: سمت، واحد، مدیر مستقیم ---------------------------------------
alter table public.profiles
  add column if not exists position text not null default '',
  add column if not exists phone text not null default '',
  add column if not exists org_unit_id uuid references public.org_units(id) on delete set null,
  add column if not exists manager_id uuid references public.profiles(user_id) on delete set null;

create index if not exists profiles_manager_idx on public.profiles (manager_id);

-- ۳) جانشین در بازهٔ مرخصی ------------------------------------------------
create table if not exists public.user_substitutes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  substitute_id uuid not null references public.profiles(user_id) on delete cascade,
  start_date date not null,
  end_date date not null,
  reason text not null default '',
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  constraint user_substitutes_not_self check (user_id <> substitute_id),
  constraint user_substitutes_range check (end_date >= start_date)
);
create index if not exists user_substitutes_user_idx on public.user_substitutes (user_id, start_date desc);

-- ۴) ماتریس دسترسی میز کار ------------------------------------------------
create table if not exists public.workdesk_permissions (
  role text not null,
  action text not null,
  allowed boolean not null default false,
  updated_by uuid references public.profiles(user_id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (role, action),
  constraint workdesk_permissions_role check (role in ('admin','sales','engineering','factory','procurement','accountant','marketing','viewer')),
  constraint workdesk_permissions_action check (action in (
    'letters.create','letters.refer','results.create','letters.confidential.read',
    'reports.view_all','letters.void','letters.close','tasks.manage'
  ))
);

insert into public.workdesk_permissions (role, action, allowed)
select r.role, a.action,
  case
    when r.role = 'admin' then true
    when r.role = 'viewer' then false
    when a.action in ('letters.create','letters.refer','results.create','tasks.manage') then true
    when a.action = 'letters.close' then true
    else false
  end
from (values ('admin'),('sales'),('engineering'),('factory'),('procurement'),('accountant'),('marketing'),('viewer')) as r(role)
cross join (values
  ('letters.create'),('letters.refer'),('results.create'),('letters.confidential.read'),
  ('reports.view_all'),('letters.void'),('letters.close'),('tasks.manage')
) as a(action)
on conflict (role, action) do nothing;

-- ۵) شماره‌ساز اتمی نامه (سال/کد‌نوع/شماره) --------------------------------
create table if not exists public.letter_number_counters (
  year integer not null,
  kind text not null,
  last_number integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (year, kind)
);

create or replace function public.allocate_letter_number(p_year integer, p_kind text default 'internal')
returns text
language plpgsql
security definer
set search_path = public, pg_temp
set row_security = off
as $$
declare
  v_kind text;
  v_next integer;
begin
  if p_year not between 1300 and 1600 then
    raise exception 'سال شمسی نامعتبر است.';
  end if;
  v_kind := case p_kind when 'incoming' then 'و' when 'outgoing' then 'ص' else 'د' end;
  insert into public.letter_number_counters (year, kind, last_number)
  values (p_year, v_kind, 1)
  on conflict (year, kind) do update
    set last_number = public.letter_number_counters.last_number + 1,
        updated_at = now()
  returning last_number into v_next;
  return p_year::text || '/' || v_kind || '/' || lpad(v_next::text, 4, '0');
end;
$$;

create or replace function public.peek_letter_number(p_year integer, p_kind text default 'internal')
returns text
language sql
stable
security definer
set search_path = public, pg_temp
set row_security = off
as $$
  select p_year::text || '/' ||
    (case p_kind when 'incoming' then 'و' when 'outgoing' then 'ص' else 'د' end) || '/' ||
    lpad((coalesce((select last_number from public.letter_number_counters where year = p_year and kind = (case p_kind when 'incoming' then 'و' when 'outgoing' then 'ص' else 'د' end)), 0) + 1)::text, 4, '0');
$$;

-- ۶) مخاطبان بیرونی -------------------------------------------------------
create table if not exists public.external_parties (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'other',
  name text not null,
  phone text not null default '',
  city text not null default '',
  email text not null default '',
  address text not null default '',
  supplier_id uuid references public.suppliers(id) on delete set null,
  notes text not null default '',
  active boolean not null default true,
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint external_parties_kind check (kind in ('customer','supplier','contractor','government','other')),
  constraint external_parties_name_not_empty check (length(trim(name)) > 0)
);
create index if not exists external_parties_name_idx on public.external_parties (name);

-- ۷) نامه‌ها: گسترش جدول موجود نامه‌های اداری -----------------------------
alter table public.official_letters
  add column if not exists project_id uuid references public.projects(id) on delete set null,
  add column if not exists letter_kind text not null default 'outgoing',
  add column if not exists confidentiality text not null default 'normal',
  add column if not exists urgency text not null default 'normal',
  add column if not exists status text not null default 'registered',
  add column if not exists sender_user_id uuid references public.profiles(user_id) on delete set null,
  add column if not exists sender_party_id uuid references public.external_parties(id) on delete set null,
  add column if not exists sender_name text not null default '',
  add column if not exists external_number text not null default '',
  add column if not exists external_date text not null default '',
  add column if not exists due_date date,
  add column if not exists category text not null default '',
  add column if not exists tags text[] not null default '{}'::text[],
  add column if not exists reference_letter_id uuid references public.official_letters(id) on delete set null,
  add column if not exists parent_letter_id uuid references public.official_letters(id) on delete set null,
  add column if not exists closed_at timestamptz,
  add column if not exists close_reason text not null default '',
  add column if not exists voided_at timestamptz,
  add column if not exists void_reason text;

do $$ begin
  alter table public.official_letters
    add constraint official_letters_kind check (letter_kind in ('incoming','outgoing','internal'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.official_letters
    add constraint official_letters_confidentiality check (confidentiality in ('normal','confidential','secret'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.official_letters
    add constraint official_letters_urgency check (urgency in ('normal','urgent','immediate'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.official_letters
    add constraint official_letters_status check (status in ('draft','registered','in_progress','resolved','archived','voided'));
exception when duplicate_object then null; end $$;

create index if not exists official_letters_status_idx on public.official_letters (status, created_at desc);
create index if not exists official_letters_number_idx on public.official_letters (letter_number);
create index if not exists official_letters_creator_idx on public.official_letters (created_by);

-- ۸) گیرندگان و رونوشت نامه -----------------------------------------------
create table if not exists public.letter_recipients (
  id uuid primary key default gen_random_uuid(),
  letter_id uuid not null references public.official_letters(id) on delete cascade,
  user_id uuid references public.profiles(user_id) on delete cascade,
  party_id uuid references public.external_parties(id) on delete set null,
  kind text not null default 'to',
  created_at timestamptz not null default now(),
  constraint letter_recipients_kind check (kind in ('to','cc')),
  constraint letter_recipients_target check (user_id is not null or party_id is not null)
);
create unique index if not exists letter_recipients_unique_idx
  on public.letter_recipients (letter_id, coalesce(user_id, party_id), kind);

-- ۹) ارجاع و زنجیره -------------------------------------------------------
create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  letter_id uuid references public.official_letters(id) on delete cascade,
  task_id uuid,
  from_user_id uuid not null references public.profiles(user_id) on delete cascade,
  to_user_id uuid not null references public.profiles(user_id) on delete cascade,
  action_kind text not null default 'act',
  instruction text not null default '',
  due_date date,
  status text not null default 'sent',
  sent_at timestamptz not null default now(),
  read_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  returned_at timestamptz,
  return_reason text not null default '',
  parent_referral_id uuid references public.referrals(id) on delete set null,
  chain_id uuid not null default gen_random_uuid(),
  chain_level integer not null default 1,
  parallel_group uuid,
  completion_mode text not null default 'all',
  to_behalf_of uuid references public.profiles(user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint referrals_target check (letter_id is not null or task_id is not null),
  constraint referrals_action check (action_kind in ('act','inform','opinion','approve','follow')),
  constraint referrals_status check (status in ('sent','read','in_progress','done','returned','reclaimed','cancelled')),
  constraint referrals_completion check (completion_mode in ('all','any'))
);
create index if not exists referrals_letter_idx on public.referrals (letter_id, chain_id);
create index if not exists referrals_task_idx on public.referrals (task_id);
create index if not exists referrals_to_idx on public.referrals (to_user_id, status);
create unique index if not exists referrals_active_letter_unique_idx
  on public.referrals (letter_id, to_user_id)
  where status in ('sent','read','in_progress') and letter_id is not null;
create unique index if not exists referrals_active_task_unique_idx
  on public.referrals (task_id, to_user_id)
  where status in ('sent','read','in_progress') and task_id is not null;

-- زنجیره: شناسه و سطح از والد ارث می‌برد، و حلقه/خودارجاعی/کاربر غیرفعال رد می‌شود
create or replace function public.workdesk_referral_guard()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
set row_security = off
as $$
declare
  v_parent public.referrals;
  v_cycle boolean := false;
begin
  if new.to_user_id = new.from_user_id then
    raise exception 'ارجاع به خود مجاز نیست.';
  end if;
  if not exists (select 1 from public.profiles p where p.user_id = new.to_user_id and p.status = 'active') then
    raise exception 'کاربر مقصد غیرفعال است و ارجاع به او مجاز نیست.';
  end if;
  if new.parent_referral_id is not null then
    select * into v_parent from public.referrals where id = new.parent_referral_id;
    if found then
      new.chain_id := v_parent.chain_id;
      new.chain_level := v_parent.chain_level + 1;
    end if;
    with recursive up as (
      select r.id, r.parent_referral_id, r.from_user_id, r.to_user_id
      from public.referrals r where r.id = new.parent_referral_id
      union all
      select p.id, p.parent_referral_id, p.from_user_id, p.to_user_id
      from public.referrals p join up on p.id = up.parent_referral_id
    )
    select exists (select 1 from up where up.from_user_id = new.to_user_id) into v_cycle;
    if coalesce(v_cycle, false) then
      raise exception 'این ارجاع حلقه‌ای است؛ شخص مقصد قبلاً در همین زنجیره مسئول بوده است.';
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists referrals_guard on public.referrals;
create trigger referrals_guard before insert or update on public.referrals
for each row execute function public.workdesk_referral_guard();

-- اعلان خودکار گیرندهٔ ارجاع
create or replace function public.workdesk_referral_notify()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
set row_security = off
as $$
begin
  insert into public.notifications (user_id, kind, title, body, link_module, link_id)
  values (
    new.to_user_id,
    'referral',
    'ارجاع جدید برای شما',
    coalesce(nullif(new.instruction, ''), 'یک مورد برای اقدام به شما ارجاع شد.'),
    'workdesk',
    coalesce(new.letter_id::text, new.task_id::text)
  );
  return null;
end;
$$;

-- ۱۰) کارها: گسترش جدول موجود desk_tasks ---------------------------------
alter table public.desk_tasks
  add column if not exists description text not null default '',
  add column if not exists status text not null default 'open',
  add column if not exists progress integer not null default 0,
  add column if not exists project_id uuid references public.projects(id) on delete set null,
  add column if not exists source_kind text not null default 'manual',
  add column if not exists source_id uuid,
  add column if not exists parent_task_id uuid references public.desk_tasks(id) on delete set null,
  add column if not exists recurrence text not null default 'none',
  add column if not exists completed_at timestamptz,
  add column if not exists result_summary text not null default '',
  add column if not exists checklist jsonb not null default '[]'::jsonb;

do $$ begin
  alter table public.desk_tasks
    add constraint desk_tasks_status check (status in ('open','in_progress','blocked','done','cancelled'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.desk_tasks
    add constraint desk_tasks_recurrence check (recurrence in ('none','daily','weekly','monthly'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.desk_tasks
    add constraint desk_tasks_source check (source_kind in ('manual','letter','referral','meeting','result'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.desk_tasks
    add constraint desk_tasks_progress check (progress between 0 and 100);
exception when duplicate_object then null; end $$;

create index if not exists desk_tasks_status_idx on public.desk_tasks (status, due_date);
create index if not exists desk_tasks_project_idx on public.desk_tasks (project_id);

create table if not exists public.task_collaborators (
  task_id uuid not null references public.desk_tasks(id) on delete cascade,
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (task_id, user_id)
);

-- ۱۱) پیگیری و لاگ پیگیری -------------------------------------------------
create table if not exists public.follow_ups (
  id uuid primary key default gen_random_uuid(),
  target_kind text not null,
  target_id uuid,
  title text not null default '',
  owner_id uuid not null references public.profiles(user_id) on delete cascade,
  next_date date,
  method text not null default 'phone',
  attempts integer not null default 0,
  status text not null default 'open',
  notes text not null default '',
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint follow_ups_target check (target_kind in ('letter','task','referral','project','proforma','cheque','purchase','supplier_price','other')),
  constraint follow_ups_method check (method in ('phone','in_person','message')),
  constraint follow_ups_status check (status in ('open','done','cancelled'))
);
create index if not exists follow_ups_owner_idx on public.follow_ups (owner_id, next_date);

create table if not exists public.follow_up_logs (
  id uuid primary key default gen_random_uuid(),
  follow_up_id uuid not null references public.follow_ups(id) on delete cascade,
  happened_at date not null default current_date,
  contact text not null default '',
  summary text not null default '',
  outcome text not null default '',
  next_date date,
  document_ref text not null default '',
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists follow_up_logs_parent_idx on public.follow_up_logs (follow_up_id, happened_at desc);

-- ۱۲) نتیجه --------------------------------------------------------------
create table if not exists public.results (
  id uuid primary key default gen_random_uuid(),
  target_kind text not null,
  target_id uuid not null,
  kind text not null,
  body text not null default '',
  happened_at date not null default current_date,
  document_ref text not null default '',
  created_entity_kind text,
  created_entity_id uuid,
  created_entity_label text not null default '',
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  constraint results_target check (target_kind in ('letter','task','referral','chain')),
  constraint results_kind check (kind in ('done','rejected','cancelled','need_info','new_task','purchase','payment','receipt','contract'))
);
create index if not exists results_target_idx on public.results (target_kind, target_id);

-- ۱۳) خلاصهٔ زنجیره ------------------------------------------------------
create table if not exists public.chain_summaries (
  id uuid primary key default gen_random_uuid(),
  letter_id uuid references public.official_letters(id) on delete cascade,
  task_id uuid references public.desk_tasks(id) on delete cascade,
  chain_key text not null default '',
  body text not null default '',
  auto_generated boolean not null default true,
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chain_summaries_target check (letter_id is not null or task_id is not null)
);

-- ۱۴) یادداشت و گفتگو ----------------------------------------------------
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  entity_kind text not null,
  entity_id uuid not null,
  body text not null,
  mentions uuid[] not null default '{}'::uuid[],
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  constraint comments_entity check (entity_kind in ('letter','task','referral','result'))
);
create index if not exists comments_entity_idx on public.comments (entity_kind, entity_id, created_at);

-- ۱۵) اعلان‌ها و تنظیمات دریافت -----------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  kind text not null default 'info',
  title text not null default '',
  body text not null default '',
  link_module text not null default 'workdesk',
  link_id text not null default '',
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications (user_id, read_at, created_at desc);

create table if not exists public.notification_prefs (
  user_id uuid primary key references public.profiles(user_id) on delete cascade,
  in_app boolean not null default true,
  email boolean not null default false,
  daily_digest boolean not null default true,
  weekly_digest boolean not null default true,
  quiet_hours boolean not null default false,
  updated_at timestamptz not null default now()
);

-- ۱۶) فیلترهای ذخیره‌شده --------------------------------------------------
create table if not exists public.saved_views (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(user_id) on delete cascade,
  module text not null default 'workdesk',
  name text not null,
  filters jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint saved_views_unique unique (user_id, module, name)
);

-- ۱۷) صورتجلسه -----------------------------------------------------------
create table if not exists public.meetings (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  meeting_date date not null default current_date,
  attendees text not null default '',
  minutes text not null default '',
  project_id uuid references public.projects(id) on delete set null,
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists public.meeting_resolutions (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  body text not null,
  owner_id uuid references public.profiles(user_id) on delete set null,
  due_date date,
  task_id uuid references public.desk_tasks(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ۱۸) قالب نامه ----------------------------------------------------------
create table if not exists public.letter_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind text not null default 'outgoing',
  body text not null default '',
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  constraint letter_templates_kind check (kind in ('incoming','outgoing','internal'))
);

-- ۱۹) توابع کمکی دسترسی ---------------------------------------------------
create or replace function public.workdesk_can(p_action text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
set row_security = off
as $$
  select public.is_active_portal_staff() and (
    public.is_app_admin()
    or exists (
      select 1
      from public.workdesk_permissions x
      join public.user_roles ur on ur.user_id = auth.uid()
      where x.role = ur.role::text and x.action = p_action and x.allowed
    )
  );
$$;

-- مشاهدهٔ نامه: عمومی برای پرسنل فعال، محرمانه فقط فرستنده/گیرنده/زنجیره/مدیر مستقیم/مدیر سیستم
create or replace function public.workdesk_can_view_letter(p_letter uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
set row_security = off
as $$
  select public.is_active_portal_staff() and exists (
    select 1
    from public.official_letters l
    where l.id = p_letter and (
      public.is_app_admin()
      or l.confidentiality = 'normal'
      or l.created_by = auth.uid()
      or l.sender_user_id = auth.uid()
      or exists (select 1 from public.letter_recipients r where r.letter_id = l.id and r.user_id = auth.uid())
      or exists (
        select 1 from public.referrals f
        where f.letter_id = l.id
          and (f.from_user_id = auth.uid() or f.to_user_id = auth.uid() or f.to_behalf_of = auth.uid())
      )
      or exists (
        select 1
        from public.profiles owner_p
        join public.profiles me on me.user_id = auth.uid()
        where owner_p.user_id = l.created_by and owner_p.manager_id = me.user_id
      )
    )
  );
$$;

create or replace function public.workdesk_can_view_task(p_task uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
set row_security = off
as $$
  select public.is_active_portal_staff() and exists (
    select 1 from public.desk_tasks t
    where t.id = p_task and (
      public.is_app_admin()
      or t.created_by = auth.uid()
      or t.assignee_id = auth.uid()
      or exists (select 1 from public.task_collaborators c where c.task_id = t.id and c.user_id = auth.uid())
    )
  );
$$;

-- جانشین فعال: هنگام ارجاع، گیرندهٔ واقعی جانشین است
create or replace function public.workdesk_effective_assignee(p_user uuid)
returns uuid
language sql
stable
security definer
set search_path = public, pg_temp
set row_security = off
as $$
  select coalesce(
    (select s.substitute_id
     from public.user_substitutes s
     where s.user_id = p_user
       and (now() at time zone 'Asia/Tehran')::date between s.start_date and s.end_date
     order by s.start_date desc
     limit 1),
    p_user
  );
$$;

revoke all on function public.workdesk_can(text) from public, anon;
revoke all on function public.workdesk_can_view_letter(uuid) from public, anon;
revoke all on function public.workdesk_can_view_task(uuid) from public, anon;
revoke all on function public.workdesk_effective_assignee(uuid) from public, anon;
revoke all on function public.allocate_letter_number(integer, text) from public, anon;
revoke all on function public.peek_letter_number(integer, text) from public, anon;
grant execute on function public.workdesk_can(text) to authenticated, service_role;
grant execute on function public.workdesk_can_view_letter(uuid) to authenticated, service_role;
grant execute on function public.workdesk_can_view_task(uuid) to authenticated, service_role;
grant execute on function public.workdesk_effective_assignee(uuid) to authenticated, service_role;
grant execute on function public.allocate_letter_number(integer, text) to authenticated, service_role;
grant execute on function public.peek_letter_number(integer, text) to authenticated, service_role;

-- ۲۰) لاگ فعالیت روی تغییرات مهم -----------------------------------------
create or replace function public.workdesk_log_activity()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
set row_security = off
as $$
declare
  v_email text := '';
  v_id text;
begin
  v_id := coalesce(to_jsonb(new) ->> 'id', '');
  begin
    select coalesce(p.email, '') into v_email from public.profiles p where p.user_id = auth.uid();
  exception when others then
    v_email := '';
  end;
  insert into public.activity_logs (actor_id, actor_email, action, entity_type, entity_id, details)
  values (
    auth.uid(), coalesce(v_email, ''),
    case tg_op when 'INSERT' then 'created' else 'updated' end,
    'workdesk:' || tg_table_name,
    v_id,
    case tg_op
      when 'INSERT' then jsonb_build_object('after', to_jsonb(new))
      else jsonb_build_object('before', to_jsonb(old), 'after', to_jsonb(new))
    end
  );
  return null;
end;
$$;

drop trigger if exists workdesk_log_letters on public.official_letters;
create trigger workdesk_log_letters after insert or update on public.official_letters
for each row execute function public.workdesk_log_activity();

drop trigger if exists workdesk_log_referrals on public.referrals;
create trigger workdesk_log_referrals after insert or update on public.referrals
for each row execute function public.workdesk_log_activity();

drop trigger if exists workdesk_log_tasks on public.desk_tasks;
create trigger workdesk_log_tasks after insert or update on public.desk_tasks
for each row execute function public.workdesk_log_activity();

drop trigger if exists referrals_notify on public.referrals;
create trigger referrals_notify after insert on public.referrals
for each row execute function public.workdesk_referral_notify();

-- ۲۱) RLS ---------------------------------------------------------------
alter table public.org_units enable row level security;
alter table public.user_substitutes enable row level security;
alter table public.workdesk_permissions enable row level security;
alter table public.letter_number_counters enable row level security;
alter table public.external_parties enable row level security;
alter table public.letter_recipients enable row level security;
alter table public.referrals enable row level security;
alter table public.task_collaborators enable row level security;
alter table public.follow_ups enable row level security;
alter table public.follow_up_logs enable row level security;
alter table public.results enable row level security;
alter table public.chain_summaries enable row level security;
alter table public.comments enable row level security;
alter table public.notifications enable row level security;
alter table public.notification_prefs enable row level security;
alter table public.saved_views enable row level security;
alter table public.meetings enable row level security;
alter table public.meeting_resolutions enable row level security;
alter table public.letter_templates enable row level security;

grant select, insert, update, delete on public.org_units, public.user_substitutes, public.workdesk_permissions,
  public.external_parties, public.letter_recipients, public.referrals, public.task_collaborators,
  public.follow_ups, public.follow_up_logs, public.results, public.chain_summaries, public.comments,
  public.notifications, public.notification_prefs, public.saved_views, public.meetings,
  public.meeting_resolutions, public.letter_templates to authenticated;
grant all on public.org_units, public.user_substitutes, public.workdesk_permissions, public.letter_number_counters,
  public.external_parties, public.letter_recipients, public.referrals, public.task_collaborators,
  public.follow_ups, public.follow_up_logs, public.results, public.chain_summaries, public.comments,
  public.notifications, public.notification_prefs, public.saved_views, public.meetings,
  public.meeting_resolutions, public.letter_templates to service_role;
revoke all on public.letter_number_counters from authenticated;

-- نامه‌ها: سیاست خواندن با محرمانگی
drop policy if exists "staff read letters" on public.official_letters;
create policy "staff read letters" on public.official_letters
  for select to authenticated
  using (public.is_active_portal_staff() and public.workdesk_can_view_letter(id));
create policy "workdesk letters insert permission" on public.official_letters
  as restrictive for insert to authenticated
  with check (public.workdesk_can('letters.create'));

drop policy if exists org_units_read_staff on public.org_units;
create policy org_units_read_staff on public.org_units for select to authenticated using (public.is_active_portal_staff());
drop policy if exists org_units_write_admin on public.org_units;
create policy org_units_write_admin on public.org_units for insert to authenticated with check (public.is_app_admin());
drop policy if exists org_units_update_admin on public.org_units;
create policy org_units_update_admin on public.org_units for update to authenticated using (public.is_app_admin()) with check (public.is_app_admin());
drop policy if exists org_units_delete_admin on public.org_units;
create policy org_units_delete_admin on public.org_units for delete to authenticated using (public.is_app_admin());

drop policy if exists user_substitutes_read_staff on public.user_substitutes;
create policy user_substitutes_read_staff on public.user_substitutes for select to authenticated using (public.is_active_portal_staff());
drop policy if exists user_substitutes_write_admin on public.user_substitutes;
create policy user_substitutes_write_admin on public.user_substitutes for insert to authenticated with check (public.is_app_admin());
drop policy if exists user_substitutes_update_admin on public.user_substitutes;
create policy user_substitutes_update_admin on public.user_substitutes for update to authenticated using (public.is_app_admin()) with check (public.is_app_admin());
drop policy if exists user_substitutes_delete_admin on public.user_substitutes;
create policy user_substitutes_delete_admin on public.user_substitutes for delete to authenticated using (public.is_app_admin());

drop policy if exists workdesk_permissions_read_staff on public.workdesk_permissions;
create policy workdesk_permissions_read_staff on public.workdesk_permissions for select to authenticated using (public.is_active_portal_staff());
drop policy if exists workdesk_permissions_write_admin on public.workdesk_permissions;
create policy workdesk_permissions_write_admin on public.workdesk_permissions for insert to authenticated with check (public.is_app_admin());
drop policy if exists workdesk_permissions_update_admin on public.workdesk_permissions;
create policy workdesk_permissions_update_admin on public.workdesk_permissions for update to authenticated using (public.is_app_admin()) with check (public.is_app_admin());
drop policy if exists workdesk_permissions_delete_admin on public.workdesk_permissions;
create policy workdesk_permissions_delete_admin on public.workdesk_permissions for delete to authenticated using (public.is_app_admin());

drop policy if exists external_parties_read_staff on public.external_parties;
create policy external_parties_read_staff on public.external_parties for select to authenticated using (public.is_active_portal_staff());
drop policy if exists external_parties_write_staff on public.external_parties;
create policy external_parties_write_staff on public.external_parties for insert to authenticated with check (public.is_active_portal_staff());
drop policy if exists external_parties_update_staff on public.external_parties;
create policy external_parties_update_staff on public.external_parties for update to authenticated
  using (public.is_active_portal_staff()) with check (public.is_active_portal_staff());
drop policy if exists external_parties_delete_admin on public.external_parties;
create policy external_parties_delete_admin on public.external_parties for delete to authenticated using (public.is_app_admin());

drop policy if exists letter_recipients_read on public.letter_recipients;
create policy letter_recipients_read on public.letter_recipients for select to authenticated
  using (public.workdesk_can_view_letter(letter_id));
drop policy if exists letter_recipients_write on public.letter_recipients;
create policy letter_recipients_write on public.letter_recipients for insert to authenticated
  with check (public.is_active_portal_staff() and exists (
    select 1 from public.official_letters l where l.id = letter_id and (l.created_by = auth.uid() or public.is_app_admin())
  ));
drop policy if exists letter_recipients_delete on public.letter_recipients;
create policy letter_recipients_delete on public.letter_recipients for delete to authenticated
  using (exists (
    select 1 from public.official_letters l where l.id = letter_id and (l.created_by = auth.uid() or public.is_app_admin())
  ));

drop policy if exists referrals_read on public.referrals;
create policy referrals_read on public.referrals for select to authenticated
  using (
    public.is_active_portal_staff() and (
      public.is_app_admin()
      or from_user_id = auth.uid()
      or to_user_id = auth.uid()
      or to_behalf_of = auth.uid()
      or (letter_id is not null and public.workdesk_can_view_letter(letter_id))
      or (task_id is not null and public.workdesk_can_view_task(task_id))
    )
  );
drop policy if exists referrals_insert on public.referrals;
create policy referrals_insert on public.referrals for insert to authenticated
  with check (
    from_user_id = auth.uid()
    and public.workdesk_can('letters.refer')
    and (letter_id is null or public.workdesk_can_view_letter(letter_id))
    and (task_id is null or public.workdesk_can_view_task(task_id))
  );
drop policy if exists referrals_update on public.referrals;
create policy referrals_update on public.referrals for update to authenticated
  using (public.is_app_admin() or from_user_id = auth.uid() or to_user_id = auth.uid() or to_behalf_of = auth.uid())
  with check (public.is_app_admin() or from_user_id = auth.uid() or to_user_id = auth.uid() or to_behalf_of = auth.uid());
drop policy if exists referrals_delete on public.referrals;
create policy referrals_delete on public.referrals for delete to authenticated using (public.is_app_admin());

drop policy if exists task_collaborators_read_staff on public.task_collaborators;
create policy task_collaborators_read_staff on public.task_collaborators for select to authenticated using (public.is_active_portal_staff());
drop policy if exists task_collaborators_write on public.task_collaborators;
create policy task_collaborators_write on public.task_collaborators for insert to authenticated
  with check (public.is_active_portal_staff() and exists (
    select 1 from public.desk_tasks t where t.id = task_id and (t.created_by = auth.uid() or t.assignee_id = auth.uid() or public.is_app_admin())
  ));
drop policy if exists task_collaborators_delete on public.task_collaborators;
create policy task_collaborators_delete on public.task_collaborators for delete to authenticated
  using (exists (
    select 1 from public.desk_tasks t where t.id = task_id and (t.created_by = auth.uid() or public.is_app_admin())
  ));

-- کارها: مشاهده برای مسئول/سازنده/همکار/مدیر
drop policy if exists "desk tasks readable by owner assignee admin" on public.desk_tasks;
create policy "desk tasks readable by owner assignee admin" on public.desk_tasks
  for select to authenticated
  using (
    assignee_id = auth.uid() or created_by = auth.uid() or public.is_app_admin()
    or exists (select 1 from public.task_collaborators c where c.task_id = desk_tasks.id and c.user_id = auth.uid())
  );
create policy "workdesk task insert permission" on public.desk_tasks
  as restrictive for insert to authenticated
  with check (public.workdesk_can('tasks.manage'));

drop policy if exists follow_ups_read on public.follow_ups;
create policy follow_ups_read on public.follow_ups for select to authenticated
  using (public.is_active_portal_staff() and (public.is_app_admin() or owner_id = auth.uid() or created_by = auth.uid()));
drop policy if exists follow_ups_insert on public.follow_ups;
create policy follow_ups_insert on public.follow_ups for insert to authenticated
  with check (public.is_active_portal_staff() and created_by = auth.uid());
drop policy if exists follow_ups_update on public.follow_ups;
create policy follow_ups_update on public.follow_ups for update to authenticated
  using (public.is_app_admin() or owner_id = auth.uid() or created_by = auth.uid())
  with check (public.is_app_admin() or owner_id = auth.uid() or created_by = auth.uid());
drop policy if exists follow_ups_delete on public.follow_ups;
create policy follow_ups_delete on public.follow_ups for delete to authenticated using (public.is_app_admin());

drop policy if exists follow_up_logs_read on public.follow_up_logs;
create policy follow_up_logs_read on public.follow_up_logs for select to authenticated
  using (exists (
    select 1 from public.follow_ups f
    where f.id = follow_up_id and (public.is_app_admin() or f.owner_id = auth.uid() or f.created_by = auth.uid())
  ));
drop policy if exists follow_up_logs_insert on public.follow_up_logs;
create policy follow_up_logs_insert on public.follow_up_logs for insert to authenticated
  with check (created_by = auth.uid() and exists (
    select 1 from public.follow_ups f
    where f.id = follow_up_id and (public.is_app_admin() or f.owner_id = auth.uid() or f.created_by = auth.uid())
  ));

drop policy if exists results_read on public.results;
create policy results_read on public.results for select to authenticated
  using (
    public.is_active_portal_staff() and (
      public.is_app_admin()
      or created_by = auth.uid()
      or (target_kind = 'letter' and public.workdesk_can_view_letter(target_id))
      or (target_kind = 'task' and public.workdesk_can_view_task(target_id))
      or exists (
        select 1 from public.referrals r
        where r.id = target_id and (r.from_user_id = auth.uid() or r.to_user_id = auth.uid())
      )
      or exists (
        select 1 from public.referrals r
        where r.letter_id = target_id and (r.from_user_id = auth.uid() or r.to_user_id = auth.uid())
      )
    )
  );
drop policy if exists results_insert on public.results;
create policy results_insert on public.results for insert to authenticated
  with check (created_by = auth.uid() and public.workdesk_can('results.create'));
drop policy if exists results_update on public.results;
create policy results_update on public.results for update to authenticated
  using (public.is_app_admin() or created_by = auth.uid())
  with check (public.is_app_admin() or created_by = auth.uid());
drop policy if exists results_delete on public.results;
create policy results_delete on public.results for delete to authenticated using (public.is_app_admin());

drop policy if exists chain_summaries_read on public.chain_summaries;
create policy chain_summaries_read on public.chain_summaries for select to authenticated
  using (
    public.is_active_portal_staff() and (
      public.is_app_admin() or created_by = auth.uid()
      or (letter_id is not null and public.workdesk_can_view_letter(letter_id))
      or (task_id is not null and public.workdesk_can_view_task(task_id))
    )
  );
drop policy if exists chain_summaries_insert on public.chain_summaries;
create policy chain_summaries_insert on public.chain_summaries for insert to authenticated
  with check (created_by = auth.uid() and public.is_active_portal_staff());
drop policy if exists chain_summaries_update on public.chain_summaries;
create policy chain_summaries_update on public.chain_summaries for update to authenticated
  using (public.is_app_admin() or created_by = auth.uid())
  with check (public.is_app_admin() or created_by = auth.uid());

drop policy if exists comments_read on public.comments;
create policy comments_read on public.comments for select to authenticated
  using (
    public.is_active_portal_staff() and (
      public.is_app_admin()
      or (entity_kind = 'letter' and public.workdesk_can_view_letter(entity_id))
      or (entity_kind = 'task' and public.workdesk_can_view_task(entity_id))
      or exists (
        select 1 from public.referrals r
        where r.id = entity_id and (r.from_user_id = auth.uid() or r.to_user_id = auth.uid())
      )
    )
  );
drop policy if exists comments_insert on public.comments;
create policy comments_insert on public.comments for insert to authenticated
  with check (created_by = auth.uid() and public.is_active_portal_staff());
drop policy if exists comments_delete on public.comments;
create policy comments_delete on public.comments for delete to authenticated
  using (public.is_app_admin() or created_by = auth.uid());

drop policy if exists notifications_read_own on public.notifications;
create policy notifications_read_own on public.notifications for select to authenticated using (user_id = auth.uid());
drop policy if exists notifications_update_own on public.notifications;
create policy notifications_update_own on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists notifications_insert_staff on public.notifications;
create policy notifications_insert_staff on public.notifications for insert to authenticated
  with check (public.is_active_portal_staff());
drop policy if exists notifications_delete_own on public.notifications;
create policy notifications_delete_own on public.notifications for delete to authenticated using (user_id = auth.uid());

drop policy if exists notification_prefs_read_own on public.notification_prefs;
create policy notification_prefs_read_own on public.notification_prefs for select to authenticated using (user_id = auth.uid());
drop policy if exists notification_prefs_write_own on public.notification_prefs;
create policy notification_prefs_write_own on public.notification_prefs for insert to authenticated with check (user_id = auth.uid());
drop policy if exists notification_prefs_update_own on public.notification_prefs;
create policy notification_prefs_update_own on public.notification_prefs for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists saved_views_read_own on public.saved_views;
create policy saved_views_read_own on public.saved_views for select to authenticated using (user_id = auth.uid());
drop policy if exists saved_views_insert_own on public.saved_views;
create policy saved_views_insert_own on public.saved_views for insert to authenticated with check (user_id = auth.uid());
drop policy if exists saved_views_update_own on public.saved_views;
create policy saved_views_update_own on public.saved_views for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists saved_views_delete_own on public.saved_views;
create policy saved_views_delete_own on public.saved_views for delete to authenticated using (user_id = auth.uid());

drop policy if exists meetings_read_staff on public.meetings;
create policy meetings_read_staff on public.meetings for select to authenticated using (public.is_active_portal_staff());
drop policy if exists meetings_insert_staff on public.meetings;
create policy meetings_insert_staff on public.meetings for insert to authenticated with check (public.is_active_portal_staff() and created_by = auth.uid());
drop policy if exists meetings_update_owner on public.meetings;
create policy meetings_update_owner on public.meetings for update to authenticated
  using (public.is_app_admin() or created_by = auth.uid()) with check (public.is_app_admin() or created_by = auth.uid());

drop policy if exists meeting_resolutions_read_staff on public.meeting_resolutions;
create policy meeting_resolutions_read_staff on public.meeting_resolutions for select to authenticated
  using (public.is_active_portal_staff());
drop policy if exists meeting_resolutions_insert_staff on public.meeting_resolutions;
create policy meeting_resolutions_insert_staff on public.meeting_resolutions for insert to authenticated
  with check (public.is_active_portal_staff());

drop policy if exists letter_templates_read_staff on public.letter_templates;
create policy letter_templates_read_staff on public.letter_templates for select to authenticated using (public.is_active_portal_staff());
drop policy if exists letter_templates_write_admin on public.letter_templates;
create policy letter_templates_write_admin on public.letter_templates for insert to authenticated with check (public.is_app_admin());
drop policy if exists letter_templates_update_admin on public.letter_templates;
create policy letter_templates_update_admin on public.letter_templates for update to authenticated
  using (public.is_app_admin()) with check (public.is_app_admin());

-- ۲۲) هم‌خوانی وضعیت کار با تیک «انجام شد» (میز کار قدیم و جدید یک داده می‌بینند)
create or replace function public.workdesk_task_sync()
returns trigger
language plpgsql
as $$
begin
  if new.done and new.status <> 'done' then
    new.status := 'done';
    new.progress := 100;
    new.completed_at := coalesce(new.completed_at, now());
  end if;
  if new.status = 'done' then
    new.done := true;
  end if;
  return new;
end;
$$;

drop trigger if exists desk_tasks_sync on public.desk_tasks;
create trigger desk_tasks_sync before insert or update on public.desk_tasks
for each row execute function public.workdesk_task_sync();

-- ۲۳) شرکت‌کنندگان زنجیره می‌توانند وضعیت نامه را به‌روز کنند (ثبت نتیجه/بایگانی)
drop policy if exists "owner or admin update letters" on public.official_letters;
drop policy if exists "workdesk letters update participants" on public.official_letters;
create policy "workdesk letters update participants" on public.official_letters
  for update to authenticated
  using (public.is_active_portal_staff() and public.workdesk_can_view_letter(id))
  with check (public.is_active_portal_staff() and public.workdesk_can_view_letter(id));
