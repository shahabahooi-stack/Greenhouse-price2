alter table public.project_transactions add column if not exists attachment_paths text[] not null default '{}';

drop policy if exists ptx_read on public.project_transactions;
create policy ptx_read on public.project_transactions for select to authenticated
  using (public.has_any_app_role(auth.uid(), array['admin','accountant']::public.app_role[])
    or (is_official and public.has_any_app_role(auth.uid(), array['sales','procurement']::public.app_role[])));
drop policy if exists ptx_insert on public.project_transactions;
create policy ptx_insert on public.project_transactions for insert to authenticated
  with check (voided_at is null and (public.has_any_app_role(auth.uid(), array['admin','accountant']::public.app_role[])
    or (is_official and public.has_any_app_role(auth.uid(), array['sales','procurement']::public.app_role[]))));

drop policy if exists projects_role_read on public.projects;
create policy projects_role_read on public.projects for select to authenticated
  using (public.has_any_app_role(auth.uid(), array['admin','sales','engineering','factory','procurement','accountant']::public.app_role[]));
drop policy if exists project_contracts_finance_read on public.project_contracts;
create policy project_contracts_finance_read on public.project_contracts for select to authenticated
  using (public.has_any_app_role(auth.uid(), array['admin','sales','accountant']::public.app_role[]));
drop policy if exists profiles_read_role_gate on public.profiles;
create policy profiles_read_role_gate on public.profiles as restrictive for select to authenticated
  using (public.has_any_app_role(auth.uid(), array['admin','sales','engineering','factory','procurement','accountant']::public.app_role[]));

create policy finance_docs_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'finance-docs' and public.has_any_app_role(auth.uid(), array['admin','accountant','sales','procurement']::public.app_role[]));
create policy finance_docs_read on storage.objects for select to authenticated
  using (bucket_id = 'finance-docs' and exists (
    select 1 from public.project_transactions t where name = any (t.attachment_paths)
      and (public.has_any_app_role(auth.uid(), array['admin','accountant']::public.app_role[])
        or (t.is_official and public.has_any_app_role(auth.uid(), array['sales','procurement']::public.app_role[])))));