drop policy if exists projects_role_read on public.projects;
create policy projects_role_read on public.projects
  for select to authenticated
  using (
    public.has_any_app_role(
      auth.uid(),
      array['admin', 'sales', 'engineering', 'factory', 'procurement', 'accountant']::public.app_role[]
    )
  );

drop policy if exists projects_role_read_gate on public.projects;
create policy projects_role_read_gate on public.projects
  as restrictive for select to authenticated
  using (
    public.has_any_app_role(
      auth.uid(),
      array['admin', 'sales', 'engineering', 'factory', 'procurement', 'accountant']::public.app_role[]
    )
  );

drop policy if exists project_contracts_finance_read on public.project_contracts;
create policy project_contracts_finance_read on public.project_contracts
  for select to authenticated
  using (
    public.has_any_app_role(
      auth.uid(),
      array['admin', 'sales', 'accountant']::public.app_role[]
    )
  );

drop policy if exists project_contracts_finance_write on public.project_contracts;
create policy project_contracts_finance_write on public.project_contracts
  for all to authenticated
  using (
    public.has_any_app_role(
      auth.uid(),
      array['admin', 'sales', 'accountant']::public.app_role[]
    )
  )
  with check (
    public.has_any_app_role(
      auth.uid(),
      array['admin', 'sales', 'accountant']::public.app_role[]
    )
  );

drop policy if exists payment_milestones_finance_read on public.payment_milestones;
create policy payment_milestones_finance_read on public.payment_milestones
  for select to authenticated
  using (
    exists (
      select 1
      from public.project_contracts c
      where c.id = contract_id
        and public.has_any_app_role(
          auth.uid(),
          array['admin', 'sales', 'accountant']::public.app_role[]
        )
    )
  );

drop policy if exists payment_milestones_finance_write on public.payment_milestones;
create policy payment_milestones_finance_write on public.payment_milestones
  for all to authenticated
  using (
    exists (
      select 1
      from public.project_contracts c
      where c.id = contract_id
        and public.has_any_app_role(
          auth.uid(),
          array['admin', 'sales', 'accountant']::public.app_role[]
        )
    )
  )
  with check (
    exists (
      select 1
      from public.project_contracts c
      where c.id = contract_id
        and public.has_any_app_role(
          auth.uid(),
          array['admin', 'sales', 'accountant']::public.app_role[]
        )
    )
  );
