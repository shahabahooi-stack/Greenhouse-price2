import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bell,
  ClipboardList,
  GitBranch,
  KeyRound,
  Mail,
  Plus,
  Settings2,
  Sparkles,
  Trash2,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PortalAuth } from "./auth-context";
import { saveProfilePhoto } from "./PortalModules";
import {
  roleLabels,
  canAccessModuleForUser,
  type AppRole,
  type PortalModule,
} from "@/integrations/supabase/roles";
import {
  buildWeeklyDigest,
  faDate,
  faDateTime,
  faNumber,
  isPast,
  letterKindLabels,
  letterStatusLabels,
  letterStatusTone,
  openReferralStatuses,
  referralActionLabels,
  taskPriorityLabels,
  taskStatusLabels,
  urgencyLabels,
  type LetterRow,
  type NotificationRow,
  type OrgUnitRow,
  type ProfileRow,
  type ReferralRow,
  type TaskRow,
  type FollowUpRow,
} from "@/lib/workdesk";
import { cn } from "@/lib/utils";
import { friendlyError, technicalError, wd, type ApiError } from "@/components/workdesk/api";
import { selectBatch } from "@/integrations/store/client";
import {
  Chip,
  Empty,
  ErrorNotice,
  Field,
  Panel,
  SelectInput,
  Stat,
  TextArea,
  TextInput,
} from "@/components/workdesk/ui";

type PersonalNote = {
  id: string;
  user_id: string;
  title: string;
  body: string;
  created_at: string;
};

type Preferences = {
  default_module: PortalModule;
  weekly_digest: boolean;
};

const defaultPreferences: Preferences = { default_module: "workdesk", weekly_digest: true };

type AccountBundle = {
  key: string;
  time: number;
  profiles: ProfileRow[];
  orgUnits: OrgUnitRow[];
  letters: LetterRow[];
  myLetterIds: Set<string>;
  tasks: TaskRow[];
  referrals: ReferralRow[];
  followUps: FollowUpRow[];
  notifications: NotificationRow[];
  notes: PersonalNote[];
  preferences: Preferences;
};

// ده جدول حساب کاربری یک‌بار در دقیقه خوانده می‌شود، نه هر بار برگشتن به این صفحه.
let accountCache: AccountBundle | null = null;
const ACCOUNT_CACHE_TTL = 60_000;

const landingOptions: { value: PortalModule; label: string }[] = [
  { value: "workdesk", label: "میز کار من" },
  { value: "account", label: "حساب کاربری" },
  { value: "dashboard", label: "داشبورد و گزارش‌ها" },
  { value: "calculator", label: "متره و محاسبات" },
  { value: "projects", label: "پروژه‌ها و کارفرمایان" },
  { value: "pricing", label: "مدیریت قیمت‌های پایه" },
  { value: "users", label: "کاربران و پرسنل" },
  { value: "logistics", label: "لجستیک و بارگیری" },
  { value: "site-logs", label: "گزارش روزانهٔ کارگاه" },
  { value: "ledger", label: "مالی و حسابداری شرکت" },
  { value: "suppliers", label: "تأمین‌کنندگان و استعلام" },
  { value: "letters", label: "نامه‌های اداری" },
  { value: "activity", label: "ممیزی و رصد فعالیت‌ها" },
];

const toRowsResult = (result: { data?: unknown; error?: unknown } | undefined) => ({
  rows: Array.isArray(result?.data) ? result.data : [],
  error: result?.error ?? null,
});

export function AccountModule({
  auth,
  onNavigate,
}: {
  auth: PortalAuth;
  onNavigate: (module: PortalModule) => void;
}) {
  const cachedAccount =
    accountCache !== null &&
    accountCache.key === auth.userId &&
    Date.now() - accountCache.time < ACCOUNT_CACHE_TTL
      ? accountCache
      : null;
  const [loading, setLoading] = useState(cachedAccount === null);
  const [error, setError] = useState<ApiError>(null);
  const [profiles, setProfiles] = useState<ProfileRow[]>(cachedAccount?.profiles ?? []);
  const [orgUnits, setOrgUnits] = useState<OrgUnitRow[]>(cachedAccount?.orgUnits ?? []);
  const [letters, setLetters] = useState<LetterRow[]>(cachedAccount?.letters ?? []);
  const [myLetterIds, setMyLetterIds] = useState<Set<string>>(
    cachedAccount?.myLetterIds ?? new Set(),
  );
  const [tasks, setTasks] = useState<TaskRow[]>(cachedAccount?.tasks ?? []);
  const [referrals, setReferrals] = useState<ReferralRow[]>(cachedAccount?.referrals ?? []);
  const [followUps, setFollowUps] = useState<FollowUpRow[]>(cachedAccount?.followUps ?? []);
  const [notifications, setNotifications] = useState<NotificationRow[]>(
    cachedAccount?.notifications ?? [],
  );
  const [notes, setNotes] = useState<PersonalNote[]>(cachedAccount?.notes ?? []);
  const [preferences, setPreferences] = useState<Preferences>(
    cachedAccount?.preferences ?? defaultPreferences,
  );
  const [displayName, setDisplayName] = useState(auth.displayName);
  const [nameStatus, setNameStatus] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordStatus, setPasswordStatus] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [photo, setPhoto] = useState(auth.profilePhoto ?? "");
  const [photoBusy, setPhotoBusy] = useState(false);
  const [noteTitle, setNoteTitle] = useState("");
  const [noteBody, setNoteBody] = useState("");
  const [notesBusy, setNotesBusy] = useState(false);
  const [prefsBusy, setPrefsBusy] = useState(false);
  const [prefsStatus, setPrefsStatus] = useState("");

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      const q = await selectBatch([
        wd.from("profiles").select("*").order("display_name"),
        wd.from("org_units").select("id, name, parent_id, code").order("name"),
        wd
          .from("official_letters")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(200),
        wd.from("letter_recipients").select("letter_id, user_id").eq("user_id", auth.userId),
        wd.from("desk_tasks").select("*").order("created_at", { ascending: false }).limit(200),
        wd.from("referrals").select("*").order("created_at", { ascending: false }).limit(300),
        wd.from("follow_ups").select("*").order("next_date", { ascending: true }).limit(200),
        wd.from("notifications").select("*").order("created_at", { ascending: false }).limit(100),
        wd
          .from("personal_notes")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(100),
        wd.from("user_preferences").select("*").eq("user_id", auth.userId).limit(1),
      ]);
      const profileRows = toRowsResult(q[0]);
      const orgRows = toRowsResult(q[1]);
      const letterRows = toRowsResult(q[2]);
      const recipientRows = toRowsResult(q[3]);
      const taskRows = toRowsResult(q[4]);
      const referralRows = toRowsResult(q[5]);
      const followRows = toRowsResult(q[6]);
      const notificationRows = toRowsResult(q[7]);
      const noteRows = toRowsResult(q[8]);
      const preferenceRows = toRowsResult(q[9]);
      const firstError =
        [
          profileRows,
          orgRows,
          letterRows,
          recipientRows,
          taskRows,
          referralRows,
          followRows,
          notificationRows,
          noteRows,
          preferenceRows,
        ]
          .map((result) => result.error)
          .find(Boolean) ?? null;
      setProfiles(profileRows.rows as ProfileRow[]);
      setOrgUnits(orgRows.rows as OrgUnitRow[]);
      setLetters(letterRows.rows as LetterRow[]);
      setMyLetterIds(
        new Set(
          (recipientRows.rows as { letter_id?: string; user_id?: string }[])
            .map((row) => row.letter_id)
            .filter((id): id is string => typeof id === "string"),
        ),
      );
      setTasks(taskRows.rows as TaskRow[]);
      setReferrals(referralRows.rows as ReferralRow[]);
      setFollowUps(followRows.rows as FollowUpRow[]);
      setNotifications(notificationRows.rows as NotificationRow[]);
      setNotes(noteRows.rows as PersonalNote[]);
      const savedPreferences = (preferenceRows.rows[0] ?? null) as Partial<Preferences> | null;
      const nextPreferences: Preferences = savedPreferences
        ? {
            default_module:
              typeof savedPreferences.default_module === "string"
                ? (savedPreferences.default_module as PortalModule)
                : defaultPreferences.default_module,
            weekly_digest: savedPreferences.weekly_digest !== false,
          }
        : defaultPreferences;
      setPreferences(nextPreferences);
      accountCache = firstError
        ? null
        : {
            key: auth.userId,
            time: Date.now(),
            profiles: profileRows.rows as ProfileRow[],
            orgUnits: orgRows.rows as OrgUnitRow[],
            letters: letterRows.rows as LetterRow[],
            myLetterIds: new Set(
              (recipientRows.rows as { letter_id?: string; user_id?: string }[])
                .map((row) => row.letter_id)
                .filter((id): id is string => typeof id === "string"),
            ),
            tasks: taskRows.rows as TaskRow[],
            referrals: referralRows.rows as ReferralRow[],
            followUps: followRows.rows as FollowUpRow[],
            notifications: notificationRows.rows as NotificationRow[],
            notes: noteRows.rows as PersonalNote[],
            preferences: nextPreferences,
          };
      setError(
        firstError
          ? {
              message: friendlyError(firstError, "بارگذاری حساب کاربری انجام نشد."),
              technical: technicalError(firstError),
            }
          : null,
      );
      if (!silent) setLoading(false);
    },
    [auth.userId],
  );

  useEffect(() => {
    const cached =
      accountCache !== null &&
      accountCache.key === auth.userId &&
      Date.now() - accountCache.time < ACCOUNT_CACHE_TTL;
    if (cached) return;
    void load();
  }, [load, auth.userId]);

  useEffect(() => {
    setDisplayName(auth.displayName);
    setPhoto(auth.profilePhoto ?? "");
  }, [auth.displayName, auth.profilePhoto]);

  const profile = profiles.find((item) => item.user_id === auth.userId) ?? null;
  const manager = profiles.find((item) => item.user_id === profile?.manager_id) ?? null;
  const orgUnit = orgUnits.find((item) => item.id === profile?.org_unit_id) ?? null;

  const myLetters = useMemo(
    () =>
      letters.filter((letter) => letter.created_by === auth.userId || myLetterIds.has(letter.id)),
    [letters, myLetterIds, auth.userId],
  );
  const myTasks = useMemo(
    () =>
      tasks.filter((task) => task.assignee_id === auth.userId || task.created_by === auth.userId),
    [tasks, auth.userId],
  );
  const myOpenTasks = myTasks.filter(
    (task) => task.status !== "done" && task.status !== "cancelled",
  );
  const myLateTasks = myOpenTasks.filter((task) => isPast(task.due_date));
  const myReferrals = useMemo(
    () =>
      referrals.filter(
        (referral) =>
          (referral.to_user_id === auth.userId || referral.to_behalf_of === auth.userId) &&
          openReferralStatuses.includes(referral.status),
      ),
    [referrals, auth.userId],
  );
  const myFollowUps = followUps.filter(
    (item) => item.owner_id === auth.userId && item.status === "open",
  );
  const myNotifications = notifications.filter((item) => item.user_id === auth.userId);
  const unreadNotifications = myNotifications.filter((item) => !item.read_at);
  const digest = buildWeeklyDigest({ tasks, referrals, followUps, userId: auth.userId });
  const letterTitleById = useMemo(
    () =>
      new Map(letters.map((letter) => [letter.id, `${letter.letter_number} — ${letter.subject}`])),
    [letters],
  );

  async function changePassword() {
    setPasswordStatus("");
    if (newPassword.length < 8) {
      setPasswordStatus("رمز جدید باید حداقل ۸ نویسه باشد.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordStatus("رمز جدید و تکرار آن یکسان نیستند.");
      return;
    }
    setSavingPassword(true);
    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "change_password", currentPassword, newPassword }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { error?: string; message?: string }
        | null;
      if (!response.ok) throw new Error(payload?.error ?? "تغییر رمز انجام نشد.");
      setPasswordStatus(payload?.message ?? "رمز عبور تغییر کرد.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (cause) {
      setPasswordStatus(cause instanceof Error ? cause.message : "تغییر رمز انجام نشد.");
    } finally {
      setSavingPassword(false);
    }
  }

  async function saveDisplayName() {
    const next = displayName.trim();
    if (!next) {
      setNameStatus("نام نمایشی نمی‌تواند خالی باشد.");
      return;
    }
    if (next === auth.displayName) {
      setNameStatus("نام نمایشی تغییری نکرده است.");
      return;
    }
    setSavingName(true);
    setNameStatus("");
    try {
      const { error: updateError } = await wd
        .from("profiles")
        .update({ display_name: next })
        .eq("user_id", auth.userId);
      if (updateError) throw updateError;
      window.dispatchEvent(new CustomEvent("portal-profile-name-updated", { detail: next }));
      setNameStatus("نام نمایشی ذخیره شد.");
      await load(true);
    } catch (cause) {
      setNameStatus(friendlyError(cause, "ذخیرهٔ نام نمایشی انجام نشد."));
      setError({
        message: friendlyError(cause, "ذخیرهٔ نام نمایشی انجام نشد."),
        technical: technicalError(cause),
      });
    } finally {
      setSavingName(false);
    }
  }

  async function updatePhoto(file: File) {
    setPhotoBusy(true);
    setError(null);
    try {
      const saved = await saveProfilePhoto(file, auth.userId);
      setPhoto(saved);
      window.dispatchEvent(new CustomEvent("portal-profile-photo-updated", { detail: saved }));
    } catch (cause) {
      setError({
        message: friendlyError(cause, "ذخیرهٔ تصویر پرسنلی انجام نشد."),
        technical: technicalError(cause),
      });
    } finally {
      setPhotoBusy(false);
    }
  }

  async function savePreferences(next: Preferences) {
    setPreferences(next);
    if (accountCache) accountCache = { ...accountCache, preferences: next };
    try {
      localStorage.setItem(`portal-start:${auth.userId}`, next.default_module);
    } catch {
      /* storage may be unavailable */
    }
    setPrefsBusy(true);
    setPrefsStatus("");
    try {
      const { error: upsertError } = await wd.from("user_preferences").upsert(
        {
          id: auth.userId,
          user_id: auth.userId,
          default_module: next.default_module,
          weekly_digest: next.weekly_digest,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" },
      );
      if (upsertError) throw upsertError;
      setPrefsStatus("شخصی‌سازی ذخیره شد.");
    } catch (cause) {
      setPrefsStatus(friendlyError(cause, "ذخیرهٔ شخصی‌سازی انجام نشد."));
      setError({
        message: friendlyError(cause, "ذخیرهٔ شخصی‌سازی انجام نشد."),
        technical: technicalError(cause),
      });
    } finally {
      setPrefsBusy(false);
    }
  }

  async function addNote() {
    const body = noteBody.trim();
    if (!body) return;
    setNotesBusy(true);
    setError(null);
    try {
      const { error: insertError } = await wd.from("personal_notes").insert({
        user_id: auth.userId,
        title: noteTitle.trim(),
        body,
      });
      if (insertError) throw insertError;
      setNoteTitle("");
      setNoteBody("");
      await load(true);
    } catch (cause) {
      setError({
        message: friendlyError(cause, "ثبت یادداشت انجام نشد."),
        technical: technicalError(cause),
      });
    } finally {
      setNotesBusy(false);
    }
  }

  async function removeNote(id: string) {
    setNotesBusy(true);
    try {
      const { error: deleteError } = await wd.from("personal_notes").delete().eq("id", id);
      if (deleteError) throw deleteError;
      setNotes((current) => current.filter((note) => note.id !== id));
      if (accountCache) {
        accountCache = { ...accountCache, notes: accountCache.notes.filter((note) => note.id !== id) };
      }
    } catch (cause) {
      setError({
        message: friendlyError(cause, "حذف یادداشت انجام نشد."),
        technical: technicalError(cause),
      });
    } finally {
      setNotesBusy(false);
    }
  }

  const accessibleLandingOptions = landingOptions.filter((option) =>
    canAccessModuleForUser(auth.role, option.value, auth.permissions),
  );
  const roleSkinClass = "text-primary";

  return (
    <div className="space-y-4" dir="rtl">
      {error && <ErrorNotice error={error} onClose={() => setError(null)} />}

      <section className="overflow-hidden rounded-3xl border border-border/70 bg-card/90 shadow-soft">
        <div className="flex flex-wrap items-center gap-4 border-b border-border/60 bg-gradient-to-l from-primary/10 via-transparent to-transparent p-4 sm:p-5">
          <label
            className="group relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-2xl border border-primary/25 bg-primary/10 text-xl font-extrabold text-primary"
            title="برای تغییر تصویر پرسنلی کلیک کنید"
          >
            {photo ? (
              <img src={photo} alt="" className="size-full object-cover" />
            ) : (
              <span aria-hidden="true">{(displayName || auth.email).slice(0, 1)}</span>
            )}
            <input
              type="file"
              accept="image/*"
              aria-label="تغییر تصویر پرسنلی"
              disabled={photoBusy}
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                if (file) void updatePhoto(file);
              }}
              className="absolute inset-0 size-full cursor-pointer opacity-0"
            />
            <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/55 py-0.5 text-center text-[9px] font-bold text-white opacity-0 transition-opacity group-hover:opacity-100">
              {photoBusy ? "…" : "تغییر"}
            </span>
          </label>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold text-primary">حساب کاربری من</p>
            <h1 className="mt-0.5 truncate font-display text-xl font-extrabold">{displayName}</h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-muted-foreground">
              <Chip className={cn("bg-primary/12 text-primary", roleSkinClass)}>
                {roleLabels[auth.role as AppRole]}
              </Chip>
              <span>{auth.email}</span>
              {orgUnit && <span>· {orgUnit.name}</span>}
              {profile?.position && <span>· {profile.position}</span>}
              {manager && <span>· مدیر: {manager.display_name || manager.email}</span>}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => onNavigate("workdesk")}>
              <ClipboardList /> میز کار
            </Button>
            <Button size="sm" variant="outline" onClick={() => onNavigate("letters")}>
              <Mail /> نامه‌ها
            </Button>
          </div>
        </div>
        <div className="grid gap-2 p-3 sm:grid-cols-2">
          <Field
            label="نام نمایشی من"
            hint="این نام در سربرگ پورتال و کنار نامه‌ها نمایش داده می‌شود."
          >
            <div className="flex gap-2">
              <TextInput
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                maxLength={100}
              />
              <Button
                type="button"
                size="sm"
                onClick={() => void saveDisplayName()}
                disabled={savingName}
              >
                ذخیره
              </Button>
            </div>
          </Field>
          <div className="rounded-2xl border border-border/60 bg-background/50 p-3 text-[11.5px] leading-5 text-muted-foreground">
            <p className="flex items-center gap-1.5 font-semibold text-foreground">
              <Mail className="size-3.5 text-primary" /> اطلاعات سازمانی
            </p>
            <p className="mt-1">ایمیل: {auth.email}</p>
            <p>نقش سازمانی: {roleLabels[auth.role as AppRole]}</p>
            <p>
              کد پرسنلی: <span dir="ltr">{auth.userId.slice(0, 8)}</span>
            </p>
          </div>
          <div className="rounded-2xl border border-border/60 bg-background/50 p-3 sm:col-span-2">
            <p className="flex items-center gap-1.5 text-[11.5px] font-semibold">
              <KeyRound className="size-3.5 text-primary" /> تغییر رمز عبور
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              اگر رمز موقت را از مدیر سامانه گرفته‌اید، همین‌جا آن را با رمز شخصی خودتان عوض کنید.
            </p>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              <TextInput
                type="password"
                autoComplete="current-password"
                placeholder="رمز فعلی"
                aria-label="رمز فعلی"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
              />
              <TextInput
                type="password"
                autoComplete="new-password"
                placeholder="رمز جدید"
                aria-label="رمز جدید"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
              />
              <TextInput
                type="password"
                autoComplete="new-password"
                placeholder="تکرار رمز جدید"
                aria-label="تکرار رمز جدید"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
              />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => void changePassword()}
                disabled={savingPassword || !currentPassword || !newPassword || !confirmPassword}
              >
                {savingPassword ? "در حال ذخیره…" : "ذخیرهٔ رمز جدید"}
              </Button>
              {passwordStatus && (
                <p className="text-[11px] font-semibold text-primary" role="status">
                  {passwordStatus}
                </p>
              )}
            </div>
          </div>
        </div>
        {nameStatus && (
          <p className="px-4 pb-3 text-[11px] font-semibold text-primary" role="status">
            {nameStatus}
          </p>
        )}
      </section>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <Stat label="کارهای باز من" value={faNumber(myOpenTasks.length)} />
        <Stat label="کارهای دیرکرد" value={faNumber(myLateTasks.length)} tone="text-destructive" />
        <Stat
          label="ارجاع‌های در انتظار من"
          value={faNumber(myReferrals.length)}
          tone="text-amber-600"
        />
        <Stat label="نامه‌های من" value={faNumber(myLetters.length)} />
        <Stat label="اعلان‌های خوانده‌نشده" value={faNumber(unreadNotifications.length)} />
      </div>

      {preferences.weekly_digest && (
        <section className="rounded-2xl border border-primary/25 bg-primary/6 p-3 text-[12px] leading-6 text-foreground">
          <p className="mb-1 flex items-center gap-1.5 font-display text-[12.5px] font-bold text-primary">
            <Sparkles className="size-4" /> خلاصهٔ کاری من
          </p>
          <p>{digest}</p>
        </section>
      )}

      <div className="grid gap-3 lg:grid-cols-2">
        <Panel
          title="نامه‌های من"
          subtitle="نامه‌هایی که ثبت کرده‌ام یا برای من فرستاده شده‌اند."
          actions={
            <Button size="sm" variant="ghost" onClick={() => onNavigate("letters")}>
              همهٔ نامه‌ها
            </Button>
          }
        >
          {loading ? (
            <p className="py-6 text-center text-xs text-muted-foreground">در حال بارگذاری…</p>
          ) : myLetters.length === 0 ? (
            <Empty>نامه‌ای برای شما ثبت نشده است.</Empty>
          ) : (
            <ul className="space-y-2">
              {myLetters.slice(0, 8).map((letter) => (
                <li
                  key={letter.id}
                  className="rounded-xl border border-border/60 bg-background/40 px-3 py-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="min-w-0 truncate text-[12.5px] font-semibold">
                      {letter.subject || "بدون موضوع"}
                    </p>
                    <Chip className={letterStatusTone[letter.status]}>
                      {letterStatusLabels[letter.status]}
                    </Chip>
                  </div>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10.5px] text-muted-foreground">
                    <span dir="ltr">{letter.letter_number}</span>
                    <span>· {letterKindLabels[letter.letter_kind]}</span>
                    <span>· {faDate(letter.letter_date)}</span>
                    {letter.urgency !== "normal" && <span>· {urgencyLabels[letter.urgency]}</span>}
                    {letter.due_date && (
                      <span className={cn(isPast(letter.due_date) && "font-bold text-destructive")}>
                        · مهلت {faDate(letter.due_date)}
                      </span>
                    )}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="کارهای من"
          subtitle="کارهایی که به من سپرده شده یا خودم ساخته‌ام."
          actions={
            <Button size="sm" variant="ghost" onClick={() => onNavigate("workdesk")}>
              میز کار
            </Button>
          }
        >
          {loading ? (
            <p className="py-6 text-center text-xs text-muted-foreground">در حال بارگذاری…</p>
          ) : myTasks.length === 0 ? (
            <Empty>کاری برای شما ثبت نشده است.</Empty>
          ) : (
            <ul className="space-y-2">
              {myTasks.slice(0, 8).map((task) => (
                <li
                  key={task.id}
                  className="rounded-xl border border-border/60 bg-background/40 px-3 py-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="min-w-0 truncate text-[12.5px] font-semibold">{task.title}</p>
                    <Chip
                      className={
                        task.status === "done"
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                      }
                    >
                      {taskStatusLabels[task.status]}
                    </Chip>
                  </div>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10.5px] text-muted-foreground">
                    <span>اولویت {taskPriorityLabels[task.priority] ?? task.priority}</span>
                    <span>· پیشرفت {faNumber(task.progress)}٪</span>
                    {task.due_date && (
                      <span
                        className={cn(
                          isPast(task.due_date) &&
                            task.status !== "done" &&
                            "font-bold text-destructive",
                        )}
                      >
                        · مهلت {faDate(task.due_date)}
                      </span>
                    )}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="ارجاع‌های در انتظار من"
          subtitle="نامه‌ها و کارهایی که برای اقدام به من ارجاع شده‌اند."
          actions={
            <Button size="sm" variant="ghost" onClick={() => onNavigate("workdesk")}>
              ارجاع‌ها
            </Button>
          }
        >
          {myReferrals.length === 0 ? (
            <Empty>ارجاع بازی برای شما نیست.</Empty>
          ) : (
            <ul className="space-y-2">
              {myReferrals.slice(0, 8).map((referral) => (
                <li
                  key={referral.id}
                  className="rounded-xl border border-border/60 bg-background/40 px-3 py-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="min-w-0 truncate text-[12.5px] font-semibold">
                      {referral.instruction ||
                        (referral.letter_id ? letterTitleById.get(referral.letter_id) : "") ||
                        "ارجاع"}
                    </p>
                    <Chip className="bg-amber-500/15 text-amber-700 dark:text-amber-300">
                      {referralActionLabels[referral.action_kind]}
                    </Chip>
                  </div>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[10.5px] text-muted-foreground">
                    {referral.letter_id && (
                      <span className="truncate">{letterTitleById.get(referral.letter_id)}</span>
                    )}
                    {referral.due_date && (
                      <span
                        className={cn(isPast(referral.due_date) && "font-bold text-destructive")}
                      >
                        · مهلت {faDate(referral.due_date)}
                      </span>
                    )}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="پیگیری‌ها و اعلان‌های من"
          subtitle="پیگیری‌های باز و آخرین اعلان‌های شخصی."
          actions={
            <Button size="sm" variant="ghost" onClick={() => onNavigate("workdesk")}>
              پیگیری‌ها
            </Button>
          }
        >
          {myFollowUps.length === 0 && myNotifications.length === 0 ? (
            <Empty>پیگیری یا اعلانی برای شما ثبت نشده است.</Empty>
          ) : (
            <div className="space-y-3">
              {myFollowUps.length > 0 && (
                <ul className="space-y-2">
                  {myFollowUps.slice(0, 5).map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 bg-background/40 px-3 py-2 text-[12px]"
                    >
                      <span className="min-w-0 truncate font-semibold">{item.title}</span>
                      <span
                        className={cn(
                          "text-[10.5px]",
                          isPast(item.next_date)
                            ? "font-bold text-destructive"
                            : "text-muted-foreground",
                        )}
                      >
                        {item.next_date ? faDate(item.next_date) : "بدون تاریخ"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {myNotifications.length > 0 && (
                <ul className="space-y-2">
                  {myNotifications.slice(0, 5).map((item) => (
                    <li
                      key={item.id}
                      className="rounded-xl border border-border/60 bg-background/40 px-3 py-2 text-[12px]"
                    >
                      <p className="flex items-center gap-1.5 font-semibold">
                        <Bell className={cn("size-3.5", !item.read_at && "text-primary")} />
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                        {item.body} · {faDateTime(item.created_at)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </Panel>
      </div>

      <div className="grid gap-3 lg:grid-cols-[1.2fr_1fr]">
        <Panel
          title="یادداشت‌های شخصی من"
          subtitle="این یادداشت‌ها فقط برای خود شما قابل مشاهده و ویرایش است."
        >
          <div className="space-y-2">
            <TextInput
              placeholder="عنوان یادداشت (اختیاری)"
              value={noteTitle}
              maxLength={120}
              onChange={(event) => setNoteTitle(event.target.value)}
            />
            <TextArea
              placeholder="متن یادداشت شخصی…"
              value={noteBody}
              maxLength={4000}
              onChange={(event) => setNoteBody(event.target.value)}
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] text-muted-foreground">
                {faNumber(noteBody.length)} از ۴۰۰۰ نویسه
              </span>
              <Button
                type="button"
                size="sm"
                onClick={() => void addNote()}
                disabled={notesBusy || !noteBody.trim()}
              >
                <Plus /> افزودن یادداشت
              </Button>
            </div>
          </div>
          <div className="mt-4 space-y-2">
            {notes.length === 0 ? (
              <Empty>یادداشتی ثبت نکرده‌اید.</Empty>
            ) : (
              notes.map((note) => (
                <article
                  key={note.id}
                  className="rounded-xl border border-border/60 bg-background/40 p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      {note.title && (
                        <p className="truncate text-[12.5px] font-bold">{note.title}</p>
                      )}
                      <p className="mt-1 whitespace-pre-wrap text-[12px] leading-6 text-foreground/90">
                        {note.body}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label="حذف یادداشت"
                      disabled={notesBusy}
                      onClick={() => void removeNote(note.id)}
                      className="size-8 shrink-0 text-destructive"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    {faDateTime(note.created_at)}
                  </p>
                </article>
              ))
            )}
          </div>
        </Panel>

        <Panel
          title="شخصی‌سازی حساب"
          subtitle="تنظیمات شخصی شما روی هر دستگاهی که وارد شوید اعمال می‌شود."
          actions={<Settings2 className="size-4 text-muted-foreground" />}
        >
          <div className="space-y-3">
            <Field
              label="صفحهٔ آغازین پس از ورود"
              hint="با بازکردن پورتال، مستقیم به این بخش می‌روید."
            >
              <SelectInput
                ariaLabel="صفحهٔ آغازین"
                value={preferences.default_module}
                onChange={(value) =>
                  void savePreferences({ ...preferences, default_module: value as PortalModule })
                }
                options={accessibleLandingOptions}
              />
            </Field>
            <label className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-background/40 px-3 py-2">
              <span className="text-[12px] font-semibold">نمایش خلاصهٔ کاری در این صفحه</span>
              <input
                type="checkbox"
                className="size-4 accent-[var(--color-primary)]"
                checked={preferences.weekly_digest}
                disabled={prefsBusy}
                onChange={(event) =>
                  void savePreferences({ ...preferences, weekly_digest: event.target.checked })
                }
              />
            </label>
            <p className="rounded-xl border border-border/50 bg-secondary/40 px-3 py-2 text-[11px] leading-5 text-muted-foreground">
              نام نمایشی، تصویر پرسنلی، صفحهٔ آغازین و یادداشت‌های شخصی برای هر کاربر جداگانه ذخیره
              می‌شود؛ نامه‌ها، کارها و ارجاع‌های هر شخص هم بر اساس همین حساب فیلتر می‌شوند.
            </p>
            {prefsStatus && (
              <p className="text-[11px] font-semibold text-primary" role="status">
                {prefsStatus}
              </p>
            )}
          </div>
        </Panel>
      </div>

      {loading && (
        <p className="py-2 text-center text-xs text-muted-foreground">
          در حال بارگذاری حساب کاربری…
        </p>
      )}
      <p className="flex items-center justify-center gap-1.5 pb-2 text-[10px] text-muted-foreground">
        <UserRound className="size-3" />
        {roleLabels[auth.role as AppRole]} · {auth.email}
      </p>
    </div>
  );
}
