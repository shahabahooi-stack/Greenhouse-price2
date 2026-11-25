-- 0015) ویرایش و حذف آسان در میز کار
-- تا اینجا حذف ارجاع، پیگیری، نتیجه و خلاصه فقط برای مدیر باز بود و نامه،
-- گزارش تماس و خلاصهٔ زنجیره اصلاً سیاست حذف نداشتند. این مهاجرت اجازه می‌دهد
-- ثبت‌کننده اشتباه خودش را اصلاح یا حذف کند و مدیر همچنان همه‌چیز را بتواند.
-- سیاست‌های قدیمی با همین نام‌ها حذف و دوباره ساخته می‌شوند تا اجرای دوباره بی‌خطر باشد.

-- نامه‌ها: حذف توسط ثبت‌کننده یا مدیر (ارجاع‌ها و گیرندگان با cascade پاک می‌شوند)
drop policy if exists "workdesk letters delete" on public.official_letters;
create policy "workdesk letters delete" on public.official_letters
  for delete to authenticated
  using (
    public.is_active_portal_staff()
    and (public.is_app_admin() or created_by = auth.uid())
  );

-- ارجاع‌ها: فرستنده می‌تواند ارجاع اشتباه را پاک کند
drop policy if exists referrals_delete on public.referrals;
create policy referrals_delete on public.referrals for delete to authenticated
  using (public.is_app_admin() or from_user_id = auth.uid());

-- پیگیری‌ها: مسئول یا ثبت‌کننده
drop policy if exists follow_ups_delete on public.follow_ups;
create policy follow_ups_delete on public.follow_ups for delete to authenticated
  using (public.is_app_admin() or owner_id = auth.uid() or created_by = auth.uid());

-- گزارش تماس‌ها: ثبت‌کننده یا مدیر
drop policy if exists follow_up_logs_delete on public.follow_up_logs;
create policy follow_up_logs_delete on public.follow_up_logs for delete to authenticated
  using (public.is_app_admin() or created_by = auth.uid());

-- نتیجه‌ها: ثبت‌کننده یا مدیر
drop policy if exists results_delete on public.results;
create policy results_delete on public.results for delete to authenticated
  using (public.is_app_admin() or created_by = auth.uid());

-- خلاصهٔ زنجیره: ثبت‌کننده یا مدیر
drop policy if exists chain_summaries_delete on public.chain_summaries;
create policy chain_summaries_delete on public.chain_summaries for delete to authenticated
  using (public.is_app_admin() or created_by = auth.uid());

-- یادداشت‌ها: ویرایش متن توسط نویسنده یا مدیر
drop policy if exists comments_update on public.comments;
create policy comments_update on public.comments for update to authenticated
  using (public.is_app_admin() or created_by = auth.uid())
  with check (public.is_app_admin() or created_by = auth.uid());

-- نتیجه‌ها و یادداشت‌ها هنگام حذف نامه/کار یتیم نمانند
create or replace function public.workdesk_cleanup_letter_children()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.results where target_kind = 'letter' and target_id = old.id;
  delete from public.comments where entity_kind = 'letter' and entity_id = old.id;
  delete from public.chain_summaries where letter_id = old.id;
  return old;
end;
$$;

drop trigger if exists official_letters_cleanup on public.official_letters;
create trigger official_letters_cleanup
  before delete on public.official_letters
  for each row execute function public.workdesk_cleanup_letter_children();

create or replace function public.workdesk_cleanup_task_children()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.results where target_kind = 'task' and target_id = old.id;
  delete from public.comments where entity_kind = 'task' and entity_id = old.id;
  delete from public.chain_summaries where task_id = old.id;
  return old;
end;
$$;

drop trigger if exists desk_tasks_cleanup on public.desk_tasks;
create trigger desk_tasks_cleanup
  before delete on public.desk_tasks
  for each row execute function public.workdesk_cleanup_task_children();

-- پیگیری‌های متصل به نامه/کار حذف‌شده سرگردان نشوند
create or replace function public.workdesk_cleanup_follow_ups()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_table_name = 'official_letters' then
    update public.follow_ups set target_id = null where target_kind = 'letter' and target_id = old.id;
  else
    update public.follow_ups set target_id = null where target_kind = 'task' and target_id = old.id;
  end if;
  return old;
end;
$$;

drop trigger if exists official_letters_followups_detach on public.official_letters;
create trigger official_letters_followups_detach
  after delete on public.official_letters
  for each row execute function public.workdesk_cleanup_follow_ups();

drop trigger if exists desk_tasks_followups_detach on public.desk_tasks;
create trigger desk_tasks_followups_detach
  after delete on public.desk_tasks
  for each row execute function public.workdesk_cleanup_follow_ups();
