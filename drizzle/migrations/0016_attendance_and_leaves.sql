-- Employee attendance, shift settings, and leave requests.
create table if not exists public.employee_attendance_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  work_start_time time not null default '08:00:00',
  work_end_time time not null default '16:30:00',
  thursday_end_time time default '13:00:00',
  monthly_leave_quota_days numeric(4, 1) not null default 2.5
    check (monthly_leave_quota_days >= 0),
  flexible_grace_minutes integer not null default 15
    check (flexible_grace_minutes >= 0),
  is_active boolean not null default true,
  notes text,
  updated_at timestamptz not null default now(),
  check (work_end_time > work_start_time)
);

create table if not exists public.attendance_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  work_date date not null default ((now() at time zone 'Asia/Tehran')::date),
  clock_in timestamptz,
  clock_out timestamptz,
  duration_minutes integer not null default 0 check (duration_minutes >= 0),
  delay_minutes integer not null default 0 check (delay_minutes >= 0),
  early_leave_minutes integer not null default 0 check (early_leave_minutes >= 0),
  overtime_minutes integer not null default 0 check (overtime_minutes >= 0),
  status text not null default 'present'
    check (status in ('present', 'late', 'incomplete', 'leave', 'absent', 'remote')),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint attendance_logs_user_date_unique unique (user_id, work_date),
  constraint attendance_logs_clock_order check (
    clock_in is null or clock_out is null or clock_out >= clock_in
  )
);

create table if not exists public.leave_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  leave_type text not null
    check (leave_type in ('daily_paid', 'hourly_paid', 'medical', 'unpaid', 'special')),
  start_date date not null,
  end_date date not null,
  start_time time,
  end_time time,
  total_hours numeric(5, 2),
  reason text not null,
  substitute_user_id uuid references auth.users(id) on delete set null,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'canceled')),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  manager_note text,
  created_at timestamptz not null default now(),
  constraint leave_requests_date_order check (end_date >= start_date),
  constraint leave_requests_hourly_fields check (
    leave_type <> 'hourly_paid'
    or (
      start_date = end_date
      and start_time is not null
      and end_time is not null
      and end_time > start_time
    )
  )
);

create index if not exists attendance_logs_date_user_idx
  on public.attendance_logs (work_date desc, user_id);
create index if not exists leave_requests_user_created_idx
  on public.leave_requests (user_id, created_at desc);
create index if not exists leave_requests_pending_idx
  on public.leave_requests (status, created_at)
  where status = 'pending';

-- The new section participates in the same per-person module permission matrix.
alter table public.user_module_permissions
  drop constraint if exists user_module_permissions_module_check;
alter table public.user_module_permissions
  add constraint user_module_permissions_module_check
  check (module in (
    'workdesk', 'dashboard', 'calculator', 'projects', 'activity', 'pricing',
    'users', 'logistics', 'site-logs', 'ledger', 'suppliers', 'attendance'
  ));

create or replace function public.user_can_manage_records(p_module text, p_action text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
set row_security = off
as $$
  select public.is_active_portal_staff()
    and (
      public.is_app_admin()
      or (
        p_module in (
          'workdesk', 'dashboard', 'calculator', 'projects', 'activity', 'pricing',
          'users', 'logistics', 'site-logs', 'ledger', 'suppliers', 'attendance'
        )
        and p_action in ('edit', 'delete')
        and exists (
          select 1
          from public.user_module_permissions permission
          where permission.user_id = auth.uid()
            and permission.module = p_module
            and permission.allowed
            and case p_action
              when 'edit' then permission.can_edit
              when 'delete' then permission.can_delete
              else false
            end
        )
      )
    );
$$;
revoke all on function public.user_can_manage_records(text, text) from public, anon;
grant execute on function public.user_can_manage_records(text, text) to authenticated, service_role;

create or replace function public.user_can_access_attendance()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
set row_security = off
as $$
  select public.is_active_portal_staff()
    and (
      public.is_app_admin()
      or coalesce(
        (
          select permission.allowed
          from public.user_module_permissions permission
          where permission.user_id = auth.uid()
            and permission.module = 'attendance'
        ),
        true
      )
    );
$$;
revoke all on function public.user_can_access_attendance() from public, anon;
grant execute on function public.user_can_access_attendance() to authenticated, service_role;

create or replace function public.attendance_set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create or replace function public.attendance_apply_log_rules()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
set row_security = off
as $$
declare
  v_is_admin boolean := public.is_app_admin();
  v_can_edit boolean := public.user_can_manage_records('attendance', 'edit');
  v_start_time time := time '08:00';
  v_end_time time := time '16:30';
  v_thursday_end_time time := time '13:00';
  v_grace_minutes integer := 15;
  v_expected_in timestamptz;
  v_expected_out timestamptz;
begin
  if tg_op = 'INSERT' and not v_is_admin then
    if new.user_id is distinct from auth.uid()
       or not public.user_can_access_attendance() then
      raise exception 'ثبت تردد برای این کاربر مجاز نیست.';
    end if;
    new.work_date := (now() at time zone 'Asia/Tehran')::date;
    new.clock_in := now();
    new.clock_out := null;
  elsif tg_op = 'UPDATE' and not v_is_admin then
    if new.user_id is distinct from old.user_id
       or new.id is distinct from old.id
       or new.created_at is distinct from old.created_at then
      raise exception 'شناسه یا مالک رکورد تردد قابل تغییر نیست.';
    end if;
    if not v_can_edit
       and (
         old.user_id is distinct from auth.uid()
         or old.clock_out is not null
         or new.clock_out is null
         or new.work_date is distinct from old.work_date
         or new.clock_in is distinct from old.clock_in
         or new.note is distinct from old.note
       ) then
      raise exception 'ویرایش مستقیم تردد مجاز نیست؛ فقط ثبت خروج امکان‌پذیر است.';
    end if;
  end if;

  select
    settings.work_start_time,
    settings.work_end_time,
    coalesce(settings.thursday_end_time, time '13:00'),
    settings.flexible_grace_minutes
  into v_start_time, v_end_time, v_thursday_end_time, v_grace_minutes
  from public.employee_attendance_settings settings
  where settings.user_id = new.user_id
    and settings.is_active;

  v_start_time := coalesce(v_start_time, time '08:00');
  v_end_time := coalesce(v_end_time, time '16:30');
  v_thursday_end_time := coalesce(v_thursday_end_time, time '13:00');
  v_grace_minutes := coalesce(v_grace_minutes, 15);

  if new.clock_in is null then
    new.duration_minutes := 0;
    new.delay_minutes := 0;
    new.early_leave_minutes := 0;
    new.overtime_minutes := 0;
    if new.status not in ('leave', 'absent', 'remote') then
      new.status := 'absent';
    end if;
    return new;
  end if;

  v_expected_in := (new.work_date + v_start_time) at time zone 'Asia/Tehran';
  new.delay_minutes := greatest(
    0,
    floor(extract(epoch from (new.clock_in - v_expected_in)) / 60)::integer
      - v_grace_minutes
  );

  if new.clock_out is null then
    new.duration_minutes := 0;
    new.early_leave_minutes := 0;
    new.overtime_minutes := 0;
    new.status := 'incomplete';
    return new;
  end if;

  v_expected_out := (
    new.work_date
      + case
          when extract(dow from new.work_date) = 4 then v_thursday_end_time
          else v_end_time
        end
  ) at time zone 'Asia/Tehran';

  new.duration_minutes := greatest(
    0,
    floor(extract(epoch from (new.clock_out - new.clock_in)) / 60)::integer
  );
  new.early_leave_minutes := greatest(
    0,
    floor(extract(epoch from (v_expected_out - new.clock_out)) / 60)::integer
  );
  new.overtime_minutes := greatest(
    0,
    floor(extract(epoch from (new.clock_out - v_expected_out)) / 60)::integer
  );
  if new.status not in ('leave', 'absent', 'remote') then
    new.status := case when new.delay_minutes > 0 then 'late' else 'present' end;
  end if;
  return new;
end;
$$;

create or replace function public.attendance_validate_leave_request()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
set row_security = off
as $$
declare
  v_is_admin boolean := public.is_app_admin();
begin
  if tg_op = 'INSERT' then
    if not v_is_admin then
      if new.user_id is distinct from auth.uid()
         or not public.user_can_access_attendance()
         or new.status <> 'pending'
         or new.reviewed_by is not null
         or new.reviewed_at is not null then
        raise exception 'ثبت درخواست مرخصی مجاز نیست.';
      end if;
    end if;

    if new.leave_type = 'hourly_paid' then
      if new.start_date <> new.end_date
         or new.start_time is null
         or new.end_time is null
         or new.end_time <= new.start_time then
        raise exception 'برای مرخصی ساعتی، تاریخ باید یکسان و ساعت پایان بعد از شروع باشد.';
      end if;
      new.total_hours := round(
        (extract(epoch from (new.end_time - new.start_time)) / 3600)::numeric,
        2
      );
    else
      new.total_hours := null;
      new.start_time := null;
      new.end_time := null;
    end if;
    return new;
  end if;

  if not v_is_admin then
    if old.user_id is distinct from auth.uid()
       or old.status <> 'pending'
       or new.status <> 'canceled'
       or (to_jsonb(new) - 'status') is distinct from (to_jsonb(old) - 'status') then
      raise exception 'فقط لغو درخواست در انتظار خودتان مجاز است.';
    end if;
    return new;
  end if;

  if new.status is distinct from old.status
     and not (old.status = 'pending' and new.status in ('approved', 'rejected')) then
    raise exception 'وضعیت درخواست معتبر نیست.';
  end if;
  if new.status in ('approved', 'rejected') and old.status = 'pending' then
    new.reviewed_by := auth.uid();
    new.reviewed_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists employee_attendance_settings_updated_at
  on public.employee_attendance_settings;
create trigger employee_attendance_settings_updated_at
  before update on public.employee_attendance_settings
  for each row execute function public.attendance_set_updated_at();

drop trigger if exists attendance_logs_apply_rules on public.attendance_logs;
create trigger attendance_logs_apply_rules
  before insert or update on public.attendance_logs
  for each row execute function public.attendance_apply_log_rules();

drop trigger if exists attendance_logs_updated_at on public.attendance_logs;
create trigger attendance_logs_updated_at
  before update on public.attendance_logs
  for each row execute function public.attendance_set_updated_at();

drop trigger if exists leave_requests_validate on public.leave_requests;
create trigger leave_requests_validate
  before insert or update on public.leave_requests
  for each row execute function public.attendance_validate_leave_request();

create or replace function public.attendance_clock_in(p_note text default null)
returns public.attendance_logs
language plpgsql
security definer
set search_path = public, pg_temp
set row_security = off
as $$
declare
  v_row public.attendance_logs;
begin
  if auth.uid() is null or not public.user_can_access_attendance() then
    raise exception 'دسترسی ثبت ورود ندارید.';
  end if;

  insert into public.attendance_logs (user_id, work_date, clock_in, note, status)
  values (
    auth.uid(),
    (now() at time zone 'Asia/Tehran')::date,
    now(),
    nullif(trim(coalesce(p_note, '')), ''),
    'incomplete'
  )
  returning * into v_row;
  return v_row;
exception
  when unique_violation then
    raise exception 'برای امروز قبلاً ورود ثبت شده است.';
end;
$$;

create or replace function public.attendance_clock_out()
returns public.attendance_logs
language plpgsql
security definer
set search_path = public, pg_temp
set row_security = off
as $$
declare
  v_row public.attendance_logs;
begin
  if auth.uid() is null or not public.user_can_access_attendance() then
    raise exception 'دسترسی ثبت خروج ندارید.';
  end if;

  update public.attendance_logs
  set clock_out = now()
  where user_id = auth.uid()
    and work_date = (now() at time zone 'Asia/Tehran')::date
    and clock_out is null
  returning * into v_row;

  if not found then
    raise exception 'ورود امروز ثبت نشده یا خروج قبلاً ثبت شده است.';
  end if;
  return v_row;
end;
$$;

revoke all on function public.attendance_clock_in(text) from public, anon;
revoke all on function public.attendance_clock_out() from public, anon;
grant execute on function public.attendance_clock_in(text) to authenticated;
grant execute on function public.attendance_clock_out() to authenticated;

alter table public.employee_attendance_settings enable row level security;
alter table public.attendance_logs enable row level security;
alter table public.leave_requests enable row level security;

drop policy if exists employee_settings_read on public.employee_attendance_settings;
create policy employee_settings_read on public.employee_attendance_settings
  for select to authenticated
  using (
    public.user_can_access_attendance()
    and (
      user_id = auth.uid()
      or public.is_app_admin()
      or public.user_can_manage_records('attendance', 'edit')
      or public.user_can_manage_records('attendance', 'delete')
    )
  );
drop policy if exists employee_settings_admin_all on public.employee_attendance_settings;
create policy employee_settings_admin_all on public.employee_attendance_settings
  for all to authenticated
  using (public.is_app_admin())
  with check (public.is_app_admin());

drop policy if exists attendance_logs_read on public.attendance_logs;
create policy attendance_logs_read on public.attendance_logs
  for select to authenticated
  using (
    public.user_can_access_attendance()
    and (
      user_id = auth.uid()
      or public.is_app_admin()
      or public.user_can_manage_records('attendance', 'edit')
      or public.user_can_manage_records('attendance', 'delete')
    )
  );
drop policy if exists attendance_logs_self_insert on public.attendance_logs;
create policy attendance_logs_self_insert on public.attendance_logs
  for insert to authenticated
  with check (
    public.user_can_access_attendance()
    and (user_id = auth.uid() or public.is_app_admin())
  );
drop policy if exists attendance_logs_record_update on public.attendance_logs;
create policy attendance_logs_record_update on public.attendance_logs
  for update to authenticated
  using (public.user_can_manage_records('attendance', 'edit'))
  with check (public.user_can_manage_records('attendance', 'edit'));
drop policy if exists attendance_logs_record_delete on public.attendance_logs;
create policy attendance_logs_record_delete on public.attendance_logs
  for delete to authenticated
  using (public.user_can_manage_records('attendance', 'delete'));

drop policy if exists leave_requests_read_self_or_admin on public.leave_requests;
create policy leave_requests_read_self_or_admin on public.leave_requests
  for select to authenticated
  using (
    public.user_can_access_attendance()
    and (user_id = auth.uid() or public.is_app_admin())
  );
drop policy if exists leave_requests_insert_self on public.leave_requests;
create policy leave_requests_insert_self on public.leave_requests
  for insert to authenticated
  with check (
    public.user_can_access_attendance()
    and (user_id = auth.uid() or public.is_app_admin())
  );
drop policy if exists leave_requests_admin_update on public.leave_requests;
create policy leave_requests_admin_update on public.leave_requests
  for update to authenticated
  using (public.is_app_admin())
  with check (public.is_app_admin());
drop policy if exists leave_requests_self_cancel on public.leave_requests;
create policy leave_requests_self_cancel on public.leave_requests
  for update to authenticated
  using (user_id = auth.uid() and status = 'pending')
  with check (user_id = auth.uid() and status = 'canceled');

grant select, insert, update, delete on public.employee_attendance_settings to authenticated;
grant select, insert, update, delete on public.attendance_logs to authenticated;
grant select, insert, update on public.leave_requests to authenticated;
