-- Per-user, per-section grants for editing and deleting portal records.
alter table public.user_module_permissions
  add column if not exists can_edit boolean not null default false,
  add column if not exists can_delete boolean not null default false;

alter table public.user_module_permissions
  drop constraint if exists user_module_permissions_module_check;

alter table public.user_module_permissions
  add constraint user_module_permissions_module_check
  check (module in (
    'workdesk', 'dashboard', 'calculator', 'projects', 'activity', 'pricing',
    'users', 'logistics', 'site-logs', 'ledger', 'suppliers'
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
          'users', 'logistics', 'site-logs', 'ledger', 'suppliers'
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

create policy projects_record_update on public.projects
  for update to authenticated
  using (public.user_can_manage_records('projects', 'edit'))
  with check (public.user_can_manage_records('projects', 'edit'));
create policy projects_record_delete on public.projects
  for delete to authenticated
  using (public.user_can_manage_records('projects', 'delete'));
drop policy if exists projects_record_edit_grant_gate on public.projects;
create policy projects_record_edit_grant_gate on public.projects
  as restrictive for update to authenticated
  using (public.user_can_manage_records('projects', 'edit'))
  with check (public.user_can_manage_records('projects', 'edit'));
drop policy if exists projects_record_delete_grant_gate on public.projects;
create policy projects_record_delete_grant_gate on public.projects
  as restrictive for delete to authenticated
  using (public.user_can_manage_records('projects', 'delete'));

drop policy if exists suppliers_update on public.suppliers;
create policy suppliers_record_update on public.suppliers
  for update to authenticated
  using (
    public.has_any_app_role(
      auth.uid(),
      array['admin', 'procurement', 'engineering', 'sales', 'factory', 'accountant']::public.app_role[]
    )
    and public.user_can_manage_records('suppliers', 'edit')
  )
  with check (
    public.has_any_app_role(
      auth.uid(),
      array['admin', 'procurement', 'engineering', 'sales', 'factory', 'accountant']::public.app_role[]
    )
    and public.user_can_manage_records('suppliers', 'edit')
  );
drop policy if exists suppliers_delete on public.suppliers;
create policy suppliers_record_delete on public.suppliers
  for delete to authenticated
  using (
    public.has_any_app_role(
      auth.uid(),
      array['admin', 'procurement', 'engineering', 'sales', 'factory', 'accountant']::public.app_role[]
    )
    and public.user_can_manage_records('suppliers', 'delete')
  );

drop policy if exists supplier_quotes_update on public.supplier_quotes;
create policy supplier_quotes_record_update on public.supplier_quotes
  for update to authenticated
  using (
    public.has_any_app_role(
      auth.uid(),
      array['admin', 'procurement', 'engineering', 'sales', 'factory', 'accountant']::public.app_role[]
    )
    and public.user_can_manage_records('suppliers', 'edit')
  )
  with check (
    public.has_any_app_role(
      auth.uid(),
      array['admin', 'procurement', 'engineering', 'sales', 'factory', 'accountant']::public.app_role[]
    )
    and public.user_can_manage_records('suppliers', 'edit')
  );
drop policy if exists supplier_quotes_delete on public.supplier_quotes;
create policy supplier_quotes_record_delete on public.supplier_quotes
  for delete to authenticated
  using (
    public.has_any_app_role(
      auth.uid(),
      array['admin', 'procurement', 'engineering', 'sales', 'factory', 'accountant']::public.app_role[]
    )
    and public.user_can_manage_records('suppliers', 'delete')
  );

-- Keep existing row-visibility/ownership rules and require an explicit manager grant for mutations.
do $$
declare
  v_table text;
begin
  foreach v_table in array array[
    'desk_tasks',
    'official_letters',
    'referrals',
    'follow_ups',
    'follow_up_logs',
    'results',
    'comments',
    'chain_summaries'
  ] loop
    execute format('drop policy if exists workdesk_record_edit_grant_gate on public.%I', v_table);
    execute format(
      'create policy workdesk_record_edit_grant_gate on public.%I as restrictive for update to authenticated using (public.user_can_manage_records(''workdesk'', ''edit'')) with check (public.user_can_manage_records(''workdesk'', ''edit''))',
      v_table
    );
    execute format('drop policy if exists workdesk_record_delete_grant_gate on public.%I', v_table);
    execute format(
      'create policy workdesk_record_delete_grant_gate on public.%I as restrictive for delete to authenticated using (public.user_can_manage_records(''workdesk'', ''delete''))',
      v_table
    );
  end loop;
end;
$$;

-- Finance transactions are edited through the server API; direct deletes remain ungranted.
drop policy if exists ptx_void on public.project_transactions;
create policy ptx_record_update on public.project_transactions
  for update to authenticated
  using (
    public.is_app_admin()
    or public.user_can_manage_records('ledger', 'edit')
    or public.user_can_manage_records('ledger', 'delete')
  )
  with check (
    public.is_app_admin()
    or public.user_can_manage_records('ledger', 'edit')
    or public.user_can_manage_records('ledger', 'delete')
  );

create or replace function public.guard_project_transaction_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.role() = 'service_role' then
    return new;
  end if;
  if old.voided_at is not null then
    raise exception 'سند ابطال‌شده قابل تغییر نیست';
  end if;
  if new.voided_at is distinct from old.voided_at
    or new.void_reason is distinct from old.void_reason then
    if not public.is_app_admin()
      and not public.user_can_manage_records('ledger', 'delete') then
      raise exception 'ابطال سند به دسترسی حذف نیاز دارد';
    end if;
    if new.voided_at is null or coalesce(trim(new.void_reason), '') = '' then
      raise exception 'ابطال باید همراه با دلیل باشد';
    end if;
    if (to_jsonb(new) - 'voided_at' - 'void_reason')
      <> (to_jsonb(old) - 'voided_at' - 'void_reason') then
      raise exception 'ابطال و ویرایش سند را هم‌زمان انجام ندهید';
    end if;
    return new;
  end if;
  if not public.is_app_admin()
    and not public.user_can_manage_records('ledger', 'edit') then
    raise exception 'ویرایش سند مالی مجاز نیست';
  end if;
  return new;
end;
$$;

create or replace function public.log_project_transaction()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_action text;
begin
  -- Server-side edits and hard deletes create an audit entry after permission checks.
  if auth.role() = 'service_role' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    v_action := 'transaction_created';
  elsif new.voided_at is distinct from old.voided_at then
    v_action := 'transaction_voided';
  else
    v_action := 'transaction_updated';
  end if;
  insert into public.activity_logs (actor_id, actor_email, action, entity_type, entity_id, details)
  values (
    auth.uid(),
    coalesce((select email from public.profiles where user_id = auth.uid()), ''),
    v_action,
    'project_transaction',
    new.id::text,
    jsonb_build_object(
      'project_id', new.project_id,
      'amount_rial', new.amount_rial,
      'direction', new.direction,
      'void_reason', new.void_reason
    )
  );
  return new;
end;
$$;

drop trigger if exists project_transactions_log on public.project_transactions;
create trigger project_transactions_log
  after insert or update on public.project_transactions
  for each row execute function public.log_project_transaction();

drop policy if exists project_contracts_finance_read on public.project_contracts;
create policy project_contracts_finance_read on public.project_contracts
  for select to authenticated
  using (
    public.has_any_app_role(
      auth.uid(),
      array['admin', 'sales', 'accountant', 'procurement']::public.app_role[]
    )
  );

drop policy if exists payment_milestones_finance_read on public.payment_milestones;
create policy payment_milestones_finance_read on public.payment_milestones
  for select to authenticated
  using (
    exists (
      select 1 from public.project_contracts contract
      where contract.id = contract_id
        and public.has_any_app_role(
          auth.uid(),
          array['admin', 'sales', 'accountant', 'procurement']::public.app_role[]
        )
    )
  );

drop policy if exists project_contracts_finance_write on public.project_contracts;
create policy project_contracts_finance_insert on public.project_contracts
  for insert to authenticated
  with check (
    public.has_any_app_role(auth.uid(), array['admin', 'sales', 'accountant', 'procurement']::public.app_role[])
  );
create policy project_contracts_record_update on public.project_contracts
  for update to authenticated
  using (
    public.has_any_app_role(auth.uid(), array['admin', 'sales', 'accountant', 'procurement']::public.app_role[])
    and public.user_can_manage_records('ledger', 'edit')
  )
  with check (
    public.has_any_app_role(auth.uid(), array['admin', 'sales', 'accountant', 'procurement']::public.app_role[])
    and public.user_can_manage_records('ledger', 'edit')
  );
create policy project_contracts_record_delete on public.project_contracts
  for delete to authenticated
  using (
    public.has_any_app_role(auth.uid(), array['admin', 'sales', 'accountant', 'procurement']::public.app_role[])
    and public.user_can_manage_records('ledger', 'delete')
  );

drop policy if exists payment_milestones_finance_write on public.payment_milestones;
create policy payment_milestones_finance_insert on public.payment_milestones
  for insert to authenticated
  with check (
    exists (
      select 1 from public.project_contracts contract
      where contract.id = contract_id
        and public.has_any_app_role(auth.uid(), array['admin', 'sales', 'accountant', 'procurement']::public.app_role[])
    )
  );
create policy payment_milestones_record_update on public.payment_milestones
  for update to authenticated
  using (
    exists (
      select 1 from public.project_contracts contract
      where contract.id = contract_id
        and public.has_any_app_role(auth.uid(), array['admin', 'sales', 'accountant', 'procurement']::public.app_role[])
    )
    and public.user_can_manage_records('ledger', 'edit')
  )
  with check (
    exists (
      select 1 from public.project_contracts contract
      where contract.id = contract_id
        and public.has_any_app_role(auth.uid(), array['admin', 'sales', 'accountant', 'procurement']::public.app_role[])
    )
    and public.user_can_manage_records('ledger', 'edit')
  );
create policy payment_milestones_record_delete on public.payment_milestones
  for delete to authenticated
  using (
    exists (
      select 1 from public.project_contracts contract
      where contract.id = contract_id
        and public.has_any_app_role(auth.uid(), array['admin', 'sales', 'accountant', 'procurement']::public.app_role[])
    )
    and public.user_can_manage_records('ledger', 'delete')
  );

alter table public.shipping_manifests
  add column if not exists vehicle_plate text not null default '';

drop policy if exists shipping_manifests_logistics_write on public.shipping_manifests;
create policy shipping_manifests_logistics_insert on public.shipping_manifests
  for insert to authenticated
  with check (
    public.has_any_app_role(auth.uid(), array['admin', 'factory', 'procurement']::public.app_role[])
  );
create policy shipping_manifests_record_update on public.shipping_manifests
  for update to authenticated
  using (
    public.has_any_app_role(auth.uid(), array['admin', 'engineering', 'factory', 'procurement']::public.app_role[])
    and public.user_can_manage_records('logistics', 'edit')
  )
  with check (
    public.has_any_app_role(auth.uid(), array['admin', 'engineering', 'factory', 'procurement']::public.app_role[])
    and public.user_can_manage_records('logistics', 'edit')
  );
create policy shipping_manifests_record_delete on public.shipping_manifests
  for delete to authenticated
  using (
    public.has_any_app_role(auth.uid(), array['admin', 'engineering', 'factory', 'procurement']::public.app_role[])
    and public.user_can_manage_records('logistics', 'delete')
  );

drop policy if exists site_daily_logs_author_update on public.site_daily_logs;
create policy site_daily_logs_record_update on public.site_daily_logs
  for update to authenticated
  using (
    public.has_any_app_role(auth.uid(), array['admin', 'sales', 'engineering', 'factory']::public.app_role[])
    and public.user_can_manage_records('site-logs', 'edit')
  )
  with check (
    public.has_any_app_role(auth.uid(), array['admin', 'sales', 'engineering', 'factory']::public.app_role[])
    and public.user_can_manage_records('site-logs', 'edit')
  );
drop policy if exists site_daily_logs_admin_delete on public.site_daily_logs;
create policy site_daily_logs_record_delete on public.site_daily_logs
  for delete to authenticated
  using (
    public.has_any_app_role(auth.uid(), array['admin', 'sales', 'engineering', 'factory']::public.app_role[])
    and public.user_can_manage_records('site-logs', 'delete')
  );

drop policy if exists site_log_photos_author_update on storage.objects;
create policy site_log_photos_record_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'site-log-photos'
    and public.user_can_manage_records('site-logs', 'edit')
    and exists (
      select 1 from public.site_daily_logs log
      where log.photo_paths @> array[name]
    )
  )
  with check (
    bucket_id = 'site-log-photos'
    and public.user_can_manage_records('site-logs', 'edit')
    and exists (
      select 1 from public.site_daily_logs log
      where log.photo_paths @> array[name]
    )
  );
drop policy if exists site_log_photos_author_delete on storage.objects;
create policy site_log_photos_record_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'site-log-photos'
    and public.user_can_manage_records('site-logs', 'delete')
    and exists (
      select 1 from public.site_daily_logs log
      where log.photo_paths @> array[name]
    )
  );
