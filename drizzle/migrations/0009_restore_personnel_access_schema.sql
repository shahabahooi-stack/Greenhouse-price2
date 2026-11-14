alter table public.profiles
  add column if not exists status text not null default 'active' check (status in ('active', 'suspended')),
  add column if not exists avatar_path text;

create table if not exists public.user_module_permissions (
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  module text not null check (module in ('dashboard','calculator','projects','activity','pricing','users','logistics','site-logs','ledger','suppliers')),
  allowed boolean not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, module)
);
grant select, insert, update, delete on public.user_module_permissions to authenticated;
grant all on public.user_module_permissions to service_role;
alter table public.user_module_permissions enable row level security;
create policy user_module_permissions_read_self_or_admin on public.user_module_permissions for select to authenticated using (user_id = auth.uid() or public.is_app_admin());
create policy user_module_permissions_admin_insert on public.user_module_permissions for insert to authenticated with check (public.is_app_admin());
create policy user_module_permissions_admin_update on public.user_module_permissions for update to authenticated using (public.is_app_admin()) with check (public.is_app_admin());
create policy user_module_permissions_admin_delete on public.user_module_permissions for delete to authenticated using (public.is_app_admin());

create or replace function public.is_active_portal_staff()
returns boolean language sql stable security definer set search_path = public, pg_temp set row_security = off as $$
  select exists (select 1 from public.user_roles r join public.profiles p on p.user_id = r.user_id where r.user_id = auth.uid() and p.status = 'active');
$$;
revoke all on function public.is_active_portal_staff() from public, anon;
grant execute on function public.is_active_portal_staff() to authenticated, service_role;

drop policy if exists profiles_read_active_staff on public.profiles;
create policy profiles_read_active_staff on public.profiles for select to authenticated using (public.is_active_portal_staff());
drop policy if exists profiles_read_role_gate on public.profiles;
create policy profiles_read_role_gate on public.profiles as restrictive for select to authenticated using (user_id = auth.uid() or public.is_active_portal_staff());

create or replace function public.has_any_app_role(p_user_id uuid, p_roles public.app_role[])
returns boolean language sql stable security definer set search_path = public, pg_temp set row_security = off as $$
  select exists (select 1 from public.user_roles r join public.profiles p on p.user_id = r.user_id where r.user_id = p_user_id and r.user_id = auth.uid() and r.role = any (p_roles) and p.status = 'active');
$$;

revoke update on public.profiles from authenticated;
grant update (avatar_path) on public.profiles to authenticated;
drop policy if exists profiles_update_own_avatar on public.profiles;
create policy profiles_update_own_avatar on public.profiles for update to authenticated using (user_id = auth.uid() and status = 'active') with check (user_id = auth.uid() and status = 'active');

create policy profile_photos_read_active_staff on storage.objects for select to authenticated using (bucket_id = 'profile-photos' and public.is_active_portal_staff());
create policy profile_photos_insert_own on storage.objects for insert to authenticated with check (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = auth.uid()::text and public.is_active_portal_staff());
create policy profile_photos_update_own on storage.objects for update to authenticated using (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = auth.uid()::text and public.is_active_portal_staff()) with check (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = auth.uid()::text and public.is_active_portal_staff());
create policy profile_photos_delete_own on storage.objects for delete to authenticated using (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = auth.uid()::text and public.is_active_portal_staff());

create or replace function public.is_staff_chat_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles r join public.profiles p on p.user_id = r.user_id where r.user_id = auth.uid() and r.role = 'admin' and p.status = 'active');
$$;
create or replace function public.can_access_staff_chat_conversation(p_conversation_key text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles r join public.profiles p on p.user_id = r.user_id where r.user_id = auth.uid() and p.status = 'active')
    and (p_conversation_key = 'general' or public.is_staff_chat_admin() or (p_conversation_key ~ '^dm-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' and auth.uid()::text in (substring(p_conversation_key from 4 for 36),substring(p_conversation_key from 41 for 36))));
$$;