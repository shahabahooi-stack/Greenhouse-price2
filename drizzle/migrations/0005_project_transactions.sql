create table public.project_transactions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete restrict,
  tx_date date not null default current_date,
  direction text not null check (direction in ('in','out')),
  is_official boolean not null default true,
  amount_rial bigint not null check (amount_rial > 0),
  method text not null check (method in ('cash','card','transfer','cheque')),
  reference_no text not null default '',
  cheque_due_date date,
  counterparty text not null default '',
  counterparty_type text not null default 'customer' check (counterparty_type in ('customer','supplier','other')),
  category text not null default 'other' check (category in ('materials','labor','transport','install','other')),
  description text not null default '',
  voided_at timestamptz,
  void_reason text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index project_transactions_project_idx on public.project_transactions (project_id, tx_date desc);
grant select, insert, update on public.project_transactions to authenticated;
grant all on public.project_transactions to service_role;
alter table public.project_transactions enable row level security;
create policy ptx_read on public.project_transactions for select to authenticated
  using (public.is_app_admin() or (is_official and public.has_any_app_role(auth.uid(), array['sales','procurement']::public.app_role[])));
create policy ptx_insert on public.project_transactions for insert to authenticated
  with check (voided_at is null and (public.is_app_admin() or (is_official and public.has_any_app_role(auth.uid(), array['sales','procurement']::public.app_role[]))));
create policy ptx_void on public.project_transactions for update to authenticated
  using (public.is_app_admin()) with check (public.is_app_admin());

create or replace function public.guard_project_transaction_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.voided_at is not null then raise exception 'سند ابطال‌شده قابل تغییر نیست'; end if;
  if new.voided_at is null or coalesce(trim(new.void_reason),'') = '' then raise exception 'فقط ابطال با ذکر دلیل مجاز است'; end if;
  if (to_jsonb(new) - 'voided_at' - 'void_reason') <> (to_jsonb(old) - 'voided_at' - 'void_reason') then
    raise exception 'ویرایش سند مالی مجاز نیست؛ ابطال و ثبت مجدد کنید';
  end if;
  return new;
end $$;
create trigger project_transactions_guard before update on public.project_transactions
  for each row execute function public.guard_project_transaction_update();

create or replace function public.log_project_transaction()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.activity_logs (actor_id, actor_email, action, entity_type, entity_id, details)
  values (auth.uid(), coalesce((select email from public.profiles where user_id = auth.uid()), ''),
    case when tg_op = 'INSERT' then 'transaction_created' else 'transaction_voided' end,
    'project_transaction', new.id::text,
    jsonb_build_object('project_id', new.project_id, 'amount_rial', new.amount_rial, 'direction', new.direction, 'void_reason', new.void_reason));
  return new;
end $$;
create trigger project_transactions_log after insert or update on public.project_transactions
  for each row execute function public.log_project_transaction();