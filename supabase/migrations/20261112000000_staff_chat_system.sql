create or replace function public.is_staff_chat_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = auth.uid()
      and role = 'admin'
  );
$$;

create or replace function public.can_access_staff_chat_conversation(p_conversation_key text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_conversation_key = 'general'
    or public.is_staff_chat_admin()
    or (
      p_conversation_key ~ '^dm-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      and auth.uid()::text in (
        substring(p_conversation_key from 4 for 36),
        substring(p_conversation_key from 41 for 36)
      )
    );
$$;

revoke all on function public.is_staff_chat_admin() from public, anon;
revoke all on function public.can_access_staff_chat_conversation(text) from public, anon;
grant execute on function public.is_staff_chat_admin() to authenticated;
grant execute on function public.can_access_staff_chat_conversation(text) to authenticated;

create table if not exists public.staff_chat_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_key text not null,
  sender_id uuid not null references auth.users(id) on delete cascade,
  sender_name text not null,
  text text,
  attachment_url text,
  attachment_name text,
  attachment_type text,
  attachment_size bigint,
  is_edited boolean not null default false,
  is_deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint staff_chat_message_content check (
    nullif(btrim(text), '') is not null or attachment_url is not null
  ),
  constraint staff_chat_message_attachment check (
    (attachment_url is null and attachment_name is null and attachment_type is null and attachment_size is null)
    or
    (attachment_url is not null and attachment_name is not null and attachment_type is not null and attachment_size is not null and attachment_size between 0 and 15728640)
  )
);

create index if not exists staff_chat_messages_conversation_created_idx
  on public.staff_chat_messages (conversation_key, created_at desc);

alter table public.staff_chat_messages enable row level security;

drop policy if exists "Authenticated users read allowed staff chats" on public.staff_chat_messages;
create policy "Authenticated users read allowed staff chats"
  on public.staff_chat_messages for select to authenticated
  using (public.can_access_staff_chat_conversation(conversation_key));

drop policy if exists "Users send messages as themselves" on public.staff_chat_messages;
create policy "Users send messages as themselves"
  on public.staff_chat_messages for insert to authenticated
  with check (
    sender_id = auth.uid()
    and public.can_access_staff_chat_conversation(conversation_key)
  );

drop policy if exists "Senders and admins update messages" on public.staff_chat_messages;
create policy "Senders and admins update messages"
  on public.staff_chat_messages for update to authenticated
  using (sender_id = auth.uid() or public.is_staff_chat_admin())
  with check (
    (sender_id = auth.uid() or public.is_staff_chat_admin())
    and public.can_access_staff_chat_conversation(conversation_key)
  );

create or replace function public.guard_staff_chat_message_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  is_admin boolean := public.is_staff_chat_admin();
begin
  if new.id is distinct from old.id
    or new.conversation_key is distinct from old.conversation_key
    or new.sender_id is distinct from old.sender_id
    or new.sender_name is distinct from old.sender_name
    or new.attachment_url is distinct from old.attachment_url
    or new.attachment_name is distinct from old.attachment_name
    or new.attachment_type is distinct from old.attachment_type
    or new.attachment_size is distinct from old.attachment_size
    or new.created_at is distinct from old.created_at
  then
    raise exception 'Staff chat message metadata cannot be changed';
  end if;

  if old.is_deleted then
    raise exception 'Deleted staff chat messages cannot be changed';
  end if;

  if new.is_deleted then
    if new.text is distinct from old.text or new.is_edited is distinct from old.is_edited then
      raise exception 'A message deletion cannot also edit message text';
    end if;
  elsif new.text is distinct from old.text then
    if not new.is_edited or new.is_deleted then
      raise exception 'Editing a message must mark it as edited';
    end if;
  elsif new.is_edited is distinct from old.is_edited then
    raise exception 'The edited marker cannot change without editing message text';
  end if;

  if not is_admin and old.sender_id <> auth.uid() then
    raise exception 'Only the message sender or an admin may update a message';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists guard_staff_chat_message_update on public.staff_chat_messages;
create trigger guard_staff_chat_message_update
  before update on public.staff_chat_messages
  for each row execute function public.guard_staff_chat_message_update();

create or replace function public.set_staff_chat_sender_name()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.sender_id <> auth.uid() then
    raise exception 'Messages must be sent as the authenticated user';
  end if;

  select coalesce(nullif(btrim(display_name), ''), nullif(btrim(username), ''), 'همکار')
    into new.sender_name
  from public.profiles
  where user_id = auth.uid();

  if new.sender_name is null then
    new.sender_name := 'همکار';
  end if;
  return new;
end;
$$;

drop trigger if exists set_staff_chat_sender_name on public.staff_chat_messages;
create trigger set_staff_chat_sender_name
  before insert on public.staff_chat_messages
  for each row execute function public.set_staff_chat_sender_name();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'staff-chat',
  'staff-chat',
  false,
  15728640,
  null
)
on conflict (id) do update
set public = false,
    file_size_limit = 15728640,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Staff chat users read conversation files" on storage.objects;
create policy "Staff chat users read conversation files"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'staff-chat'
    and public.can_access_staff_chat_conversation((storage.foldername(name))[1])
  );

drop policy if exists "Staff chat users upload conversation files" on storage.objects;
create policy "Staff chat users upload conversation files"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'staff-chat'
    and public.can_access_staff_chat_conversation((storage.foldername(name))[1])
  );

drop policy if exists "Staff chat users remove own conversation files" on storage.objects;
create policy "Staff chat users remove own conversation files"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'staff-chat'
    and public.can_access_staff_chat_conversation((storage.foldername(name))[1])
    and left(storage.filename(name), 37) = auth.uid()::text || '-'
  );

grant select, insert, update on public.staff_chat_messages to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'staff_chat_messages'
    )
  then
    alter publication supabase_realtime add table public.staff_chat_messages;
  end if;
end;
$$;
