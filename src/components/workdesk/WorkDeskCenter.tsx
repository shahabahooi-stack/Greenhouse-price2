import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bell,
  ChartNoAxesCombined,
  ChevronRight,
  ClipboardList,
  GitBranch,
  LayoutDashboard,
  Mail,
  RefreshCw,
  Settings,
  Timer,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { WorkDesk, deskConfigs } from "@/components/portal/WorkDesk";
import type { PortalAuth } from "@/components/portal/auth-context";
import type { AppRole, PortalModule } from "@/integrations/supabase/roles";
import {
  faDate,
  faDateTime,
  faNumber,
  isPast,
  openReferralStatuses,
  type ChainSummaryRow,
  type CommentRow,
  type FollowUpLogRow,
  type FollowUpRow,
  type LetterRow,
  type NotificationRow,
  type OrgUnitRow,
  type ProfileRow,
  type ReferralRow,
  type ResultRow,
  type TaskRow,
  type WorkdeskPermissions,
} from "@/lib/workdesk";
import { cn } from "@/lib/utils";
import { selectBatch } from "@/integrations/store/client";
import {
  markNotificationsRead,
  toApiError,
  wd,
  type ApiError,
} from "./api";
import { Chip, ErrorNotice, TODAY } from "./ui";
import { LettersWorkspace } from "./LettersWorkspace";
import { TasksWorkspace } from "./TasksWorkspace";
import { ReferralsWorkspace } from "./ReferralsWorkspace";
import { FollowUpsWorkspace } from "./FollowUpsWorkspace";
import { ReportsWorkspace } from "./ReportsWorkspace";
import { AdminWorkspace } from "./AdminWorkspace";

export type ProjectRef = { id: string; name: string };
export type MatrixRow = { role: string; action: string; allowed: boolean };
export type SubstituteRow = {
  id: string;
  user_id: string;
  substitute_id: string;
  start_date: string;
  end_date: string;
  reason: string;
};

export type WorkdeskBundle = {
  letters: LetterRow[];
  referrals: ReferralRow[];
  tasks: TaskRow[];
  followUps: FollowUpRow[];
  followUpLogs: FollowUpLogRow[];
  results: ResultRow[];
  comments: CommentRow[];
  notifications: NotificationRow[];
  summaries: ChainSummaryRow[];
  people: ProfileRow[];
  orgUnits: OrgUnitRow[];
  projects: ProjectRef[];
  permissions: WorkdeskPermissions;
  matrix: MatrixRow[];
  substitutes: SubstituteRow[];
};

// Module-level cache so returning to the workdesk does not re-fetch all 14 tables.
let workdeskCache: { key: string; data: WorkdeskBundle; time: number } | null = null;
const WORKDESK_CACHE_TTL = 60_000;

const emptyBundle: WorkdeskBundle = {
  letters: [],
  referrals: [],
  tasks: [],
  followUps: [],
  followUpLogs: [],
  results: [],
  comments: [],
  notifications: [],
  summaries: [],
  people: [],
  orgUnits: [],
  projects: [],
  permissions: {},
  matrix: [],
  substitutes: [],
};

type LoadResult = { data: unknown[] | null; error: unknown };

const toLoadResult = (result: { data?: unknown; error?: unknown } | undefined): LoadResult => ({
  data: Array.isArray(result?.data) ? result.data : [],
  error: result?.error ?? null,
});

/** اگر ماتریس دسترسی برای این نقش ردیفی نداشت، پیش‌فرض کارکنان فعال */
const defaultPermissions: WorkdeskPermissions = {
  "letters.create": true,
  "letters.refer": true,
  "results.create": true,
  "letters.confidential.read": false,
  "reports.view_all": false,
  "letters.void": false,
  "letters.close": true,
  "tasks.manage": true,
};

/** رنگ اختصاصی هر پوزیشن کاری؛ همان پالت میز کار قدیم، بدون رنگ مشترک */
const roleSkins: Record<AppRole, { solid: string; soft: string; text: string; border: string }> = {
  admin: { solid: "bg-desk-indigo", soft: "bg-desk-indigo/12", text: "text-desk-indigo", border: "border-desk-indigo/35" },
  engineering: { solid: "bg-desk-ocean", soft: "bg-desk-ocean/12", text: "text-desk-ocean", border: "border-desk-ocean/35" },
  accountant: { solid: "bg-desk-emerald", soft: "bg-desk-emerald/12", text: "text-desk-emerald", border: "border-desk-emerald/35" },
  procurement: { solid: "bg-desk-amber", soft: "bg-desk-amber/15", text: "text-desk-amber", border: "border-desk-amber/40" },
  factory: { solid: "bg-desk-steel", soft: "bg-desk-steel/12", text: "text-desk-steel", border: "border-desk-steel/35" },
  sales: { solid: "bg-desk-teal", soft: "bg-desk-teal/12", text: "text-desk-teal", border: "border-desk-teal/35" },
  marketing: { solid: "bg-desk-magenta", soft: "bg-desk-magenta/12", text: "text-desk-magenta", border: "border-desk-magenta/35" },
  viewer: { solid: "bg-desk-violet", soft: "bg-desk-violet/12", text: "text-desk-violet", border: "border-desk-violet/35" },
};

type TabId = "overview" | "letters" | "tasks" | "referrals" | "followups" | "reports" | "admin";

const tabs: { id: TabId; label: string; icon: LucideIcon; adminOnly?: boolean }[] = [
  { id: "overview", label: "یک نگاه", icon: LayoutDashboard },
  { id: "letters", label: "نامه‌ها", icon: Mail },
  { id: "tasks", label: "کارها", icon: ClipboardList },
  { id: "referrals", label: "ارجاع‌ها", icon: GitBranch },
  { id: "followups", label: "پیگیری‌ها", icon: Timer },
  { id: "reports", label: "گزارش‌ها", icon: ChartNoAxesCombined },
  { id: "admin", label: "تنظیمات و دسترسی", icon: Settings, adminOnly: true },
];

export function WorkDeskCenter({
  auth,
  onNavigate,
}: {
  auth: PortalAuth;
  onNavigate: (module: PortalModule) => void;
}) {
  const cacheKey = `${auth.userId}:${auth.role}`;
  const initialCached =
    workdeskCache && workdeskCache.key === cacheKey && Date.now() - workdeskCache.time < WORKDESK_CACHE_TTL
      ? workdeskCache.data
      : null;

  const [tab, setTab] = useState<TabId>("overview");
  const [data, setData] = useState<WorkdeskBundle>(initialCached ?? emptyBundle);
  const [loading, setLoading] = useState(!initialCached);
  const [error, setError] = useState<ApiError>(null);
  const [showNotifications, setShowNotifications] = useState(false);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    // هر ۱۴ جدول در یک درخواست واحد خوانده می‌شوند؛ سیاست دسترسی هر جدول همچنان
    // سمت سرور جداگانه اعمال می‌شود.
    const q = await selectBatch([
      wd.from("official_letters").select("*").order("created_at", { ascending: false }).limit(300),
      wd.from("referrals").select("*").order("created_at", { ascending: false }).limit(600),
      wd.from("desk_tasks").select("*").order("created_at", { ascending: false }).limit(300),
      wd.from("follow_ups").select("*").order("next_date", { ascending: true }).limit(300),
      wd.from("follow_up_logs").select("*").order("happened_at", { ascending: false }).limit(300),
      wd.from("results").select("*").order("created_at", { ascending: false }).limit(300),
      wd.from("comments").select("*").order("created_at", { ascending: false }).limit(500),
      wd.from("notifications").select("*").order("created_at", { ascending: false }).limit(100),
      wd.from("chain_summaries").select("*").order("created_at", { ascending: false }).limit(200),
      wd
        .from("profiles")
        .select("user_id, display_name, email, position, org_unit_id, manager_id, status, avatar_path")
        .order("display_name"),
      wd.from("org_units").select("id, name, parent_id, code").order("name"),
      wd.from("projects").select("id, name").order("updated_at", { ascending: false }).limit(300),
      wd.from("workdesk_permissions").select("role, action, allowed"),
      wd.from("user_substitutes").select("*").order("start_date", { ascending: false }).limit(100),
    ]);
    const letters = toLoadResult(q[0]);
    const referrals = toLoadResult(q[1]);
    const tasks = toLoadResult(q[2]);
    const followUps = toLoadResult(q[3]);
    const followUpLogs = toLoadResult(q[4]);
    const results = toLoadResult(q[5]);
    const comments = toLoadResult(q[6]);
    const notifications = toLoadResult(q[7]);
    const summaries = toLoadResult(q[8]);
    const people = toLoadResult(q[9]);
    const orgUnits = toLoadResult(q[10]);
    const projects = toLoadResult(q[11]);
    const matrix = toLoadResult(q[12]);
    const substitutes = toLoadResult(q[13]);
    const firstError =
      [letters, referrals, tasks, followUps, followUpLogs, results, comments, notifications, summaries, people, orgUnits, projects, matrix, substitutes]
        .map((result) => result.error)
        .find(Boolean) ?? null;
    const matrixRows = (matrix.data ?? []) as MatrixRow[];
    const rolePermissions = Object.fromEntries(
      matrixRows.filter((row) => row.role === auth.role).map((row) => [row.action, row.allowed]),
    ) as WorkdeskPermissions;
    setData({
      letters: (letters.data ?? []) as LetterRow[],
      referrals: (referrals.data ?? []) as ReferralRow[],
      tasks: (tasks.data ?? []) as TaskRow[],
      followUps: (followUps.data ?? []) as FollowUpRow[],
      followUpLogs: (followUpLogs.data ?? []) as FollowUpLogRow[],
      results: (results.data ?? []) as ResultRow[],
      comments: (comments.data ?? []) as CommentRow[],
      notifications: (notifications.data ?? []) as NotificationRow[],
      summaries: (summaries.data ?? []) as ChainSummaryRow[],
      people: (people.data ?? []) as ProfileRow[],
      orgUnits: (orgUnits.data ?? []) as OrgUnitRow[],
      projects: (projects.data ?? []) as ProjectRef[],
      matrix: matrixRows,
      substitutes: (substitutes.data ?? []) as SubstituteRow[],
      permissions: Object.keys(rolePermissions).length > 0 ? rolePermissions : defaultPermissions,
    });
    setError(firstError ? toApiError(firstError, "بارگذاری اطلاعات میز کار انجام نشد.") : null);
    if (!silent) setLoading(false);
    // Update cache for instant re-entry.
    workdeskCache = { key: cacheKey, data: {
      letters: (letters.data ?? []) as LetterRow[],
      referrals: (referrals.data ?? []) as ReferralRow[],
      tasks: (tasks.data ?? []) as TaskRow[],
      followUps: (followUps.data ?? []) as FollowUpRow[],
      followUpLogs: (followUpLogs.data ?? []) as FollowUpLogRow[],
      results: (results.data ?? []) as ResultRow[],
      comments: (comments.data ?? []) as CommentRow[],
      notifications: (notifications.data ?? []) as NotificationRow[],
      summaries: (summaries.data ?? []) as ChainSummaryRow[],
      people: (people.data ?? []) as ProfileRow[],
      orgUnits: (orgUnits.data ?? []) as OrgUnitRow[],
      projects: (projects.data ?? []) as ProjectRef[],
      matrix: matrixRows,
      substitutes: (substitutes.data ?? []) as SubstituteRow[],
      permissions: Object.keys(rolePermissions).length > 0 ? rolePermissions : defaultPermissions,
    }, time: Date.now() };
    setData(workdeskCache.data);
  }, [auth.role, auth.userId]);

  // فقط یک‌بار به‌ازای هر کاربر/نقش (یا بعد از دکمهٔ بازخوانی) بارگیری می‌شود.
  // اگر داده‌ی کش تازه باشد، هیچ درخواستی نمی‌رود؛ و شیء کش هرگز داخل آرایهٔ
  // وابستگی‌ها نمی‌آید تا هر رندر یک بار دیگر load را اجرا نکند.
  useEffect(() => {
    const cached =
      workdeskCache !== null &&
      workdeskCache.key === cacheKey &&
      Date.now() - workdeskCache.time < WORKDESK_CACHE_TTL;
    if (cached) return;
    void load(false);
  }, [load, cacheKey]);

  const nameOf = useMemo(
    () => (userId: string | null | undefined) => {
      if (!userId) return "—";
      const person = data.people.find((item) => item.user_id === userId);
      return person ? person.display_name || person.email : "کاربر ناشناس";
    },
    [data.people],
  );

  const unread = data.notifications.filter((item) => !item.read_at);
  const myOpenReferrals = data.referrals.filter(
    (referral) =>
      (referral.to_user_id === auth.userId || referral.to_behalf_of === auth.userId) &&
      openReferralStatuses.includes(referral.status),
  );
  const myLateTasks = data.tasks.filter(
    (task) => task.assignee_id === auth.userId && task.status !== "done" && isPast(task.due_date),
  );
  const todayFollowUps = data.followUps.filter(
    (item) => item.owner_id === auth.userId && item.status === "open" && item.next_date === TODAY,
  );

  const markAllRead = async () => {
    try {
      await markNotificationsRead(unread.map((item) => item.id));
      await load(true);
    } catch (cause) {
      setError(toApiError(cause, "خوانده‌شدن اعلان‌ها ثبت نشد."));
    }
  };

  const visibleTabs = tabs.filter((item) => !item.adminOnly || auth.role === "admin");
  const skin = roleSkins[auth.role];
  const desk = deskConfigs[auth.role];
  const DeskIcon = desk.icon;

  return (
    <div className="space-y-3" dir="rtl">
      {/* هویت میز کار: هر پوزیشن کاری رنگ اختصاصی خودش را دارد */}
      <section
        className={cn(
          "flex flex-wrap items-center gap-2.5 rounded-2xl border bg-card/90 px-3 py-2 shadow-soft",
          skin.border,
        )}
      >
        <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl text-white", skin.solid)}>
          <DeskIcon className="size-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-[13px] font-extrabold">{desk.title}</p>
          <p className="hidden truncate text-[10.5px] text-muted-foreground sm:block">{desk.tagline}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => void load()}
            aria-label="بارگذاری مجدد"
            disabled={loading}
            className="size-8"
          >
            <RefreshCw className={cn("size-4", loading && "animate-spin")} />
          </Button>
          <button
            type="button"
            onClick={() => setShowNotifications((value) => !value)}
            className="relative flex size-8 items-center justify-center rounded-xl border border-border/70 bg-background/60"
            aria-label={`اعلان‌ها${unread.length ? ` — ${unread.length} خوانده‌نشده` : ""}`}
            aria-expanded={showNotifications}
          >
            <Bell className="size-4" />
            {unread.length > 0 && (
              <span className="absolute -top-1 -left-1 min-w-4 rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">
                {faNumber(unread.length)}
              </span>
            )}
          </button>
        </div>
      </section>

      {/* نوار تب‌ها همیشه در دید می‌ماند تا از هر بخش بدون اسکرول به بالا برگشت داشت */}
      <nav
        aria-label="بخش‌های میز کار"
        className="z-30 -mx-1 overflow-x-auto rounded-2xl border border-border/70 bg-card px-1.5 py-1.5 shadow-soft [scrollbar-width:none] lg:sticky lg:top-[68px]"
      >
        <div className="flex min-w-max items-center gap-1">
          {visibleTabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-active={active}
                onClick={() => setTab(item.id)}
                className={cn(
                  "flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors",
                  active
                    ? cn(skin.solid, "text-white shadow-sm")
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                )}
              >
                <Icon className="size-4" />
                {item.label}
                {item.id === "referrals" && myOpenReferrals.length > 0 && (
                  <span
                    className={cn(
                      "rounded-full px-1.5 text-[10px]",
                      active ? "bg-white/25 text-white" : "bg-amber-500/20 text-amber-800 dark:text-amber-200",
                    )}
                  >
                    {faNumber(myOpenReferrals.length)}
                  </span>
                )}
              </button>
            );
          })}
          {tab !== "overview" && (
            <button
              type="button"
              onClick={() => setTab("overview")}
              className={cn(
                "ms-1 flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold transition-colors",
                skin.soft,
                skin.text,
              )}
            >
              <ChevronRight className="size-3.5" />
              بازگشت به یک نگاه
            </button>
          )}
        </div>
      </nav>

      {showNotifications && (
        <section className="rounded-2xl border border-border/70 bg-card/90 p-4 shadow-soft">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold">اعلان‌ها</h2>
            {unread.length > 0 && (
              <Button size="sm" variant="ghost" onClick={() => void markAllRead()}>
                همه خوانده شد
              </Button>
            )}
          </div>
          {data.notifications.length === 0 ? (
            <p className="py-4 text-center text-xs text-muted-foreground">اعلانی ندارید.</p>
          ) : (
            <ul className="max-h-72 space-y-1.5 overflow-y-auto">
              {data.notifications.slice(0, 20).map((item) => (
                <li
                  key={item.id}
                  className={cn(
                    "rounded-xl border px-3 py-2 text-xs",
                    item.read_at ? "border-border/50 bg-background/40" : "border-primary/30 bg-primary/5",
                  )}
                >
                  <p className="font-semibold">{item.title}</p>
                  <p className="mt-0.5 text-muted-foreground">{item.body}</p>
                  <p className="mt-1 text-[10px] text-muted-foreground">{faDateTime(item.created_at)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {error && <ErrorNotice error={error} onClose={() => setError(null)} />}

      {tab === "overview" ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => setTab("referrals")}
              className="rounded-2xl border border-border/70 bg-card/85 p-4 text-right shadow-soft transition-colors hover:border-primary/40"
            >
              <p className="text-[11px] font-semibold text-muted-foreground">ارجاع‌های باز من</p>
              <p className="mt-1 font-display text-2xl font-extrabold tabular-nums">{faNumber(myOpenReferrals.length)}</p>
            </button>
            <button
              type="button"
              onClick={() => setTab("tasks")}
              className="rounded-2xl border border-border/70 bg-card/85 p-4 text-right shadow-soft transition-colors hover:border-primary/40"
            >
              <p className="text-[11px] font-semibold text-muted-foreground">کارهای دیرکرد</p>
              <p className="mt-1 font-display text-2xl font-extrabold tabular-nums text-destructive">
                {faNumber(myLateTasks.length)}
              </p>
            </button>
            <button
              type="button"
              onClick={() => setTab("followups")}
              className="rounded-2xl border border-border/70 bg-card/85 p-4 text-right shadow-soft transition-colors hover:border-primary/40"
            >
              <p className="text-[11px] font-semibold text-muted-foreground">پیگیری‌های امروز</p>
              <p className="mt-1 font-display text-2xl font-extrabold tabular-nums">{faNumber(todayFollowUps.length)}</p>
            </button>
          </div>
          <WorkDesk auth={auth} onNavigate={onNavigate} />
        </div>
      ) : tab === "letters" ? (
        <LettersWorkspace auth={auth} data={data} nameOf={nameOf} refresh={() => load(true)} setError={setError} />
      ) : tab === "tasks" ? (
        <TasksWorkspace auth={auth} data={data} nameOf={nameOf} refresh={() => load(true)} setError={setError} />
      ) : tab === "referrals" ? (
        <ReferralsWorkspace auth={auth} data={data} nameOf={nameOf} refresh={() => load(true)} setError={setError} />
      ) : tab === "followups" ? (
        <FollowUpsWorkspace auth={auth} data={data} nameOf={nameOf} refresh={() => load(true)} setError={setError} />
      ) : tab === "reports" ? (
        <ReportsWorkspace auth={auth} data={data} nameOf={nameOf} refresh={() => load(true)} setError={setError} />
      ) : (
        <AdminWorkspace auth={auth} data={data} nameOf={nameOf} refresh={() => load(true)} setError={setError} />
      )}

      {loading && data.letters.length === 0 && (
        <p className="py-6 text-center text-xs text-muted-foreground">در حال بارگذاری میز کار…</p>
      )}
      {!loading && data.letters.length > 0 && tab === "letters" && (
        <p className="text-center text-[10px] text-muted-foreground">
          آخرین به‌روزرسانی: {faDate(new Date())} — {faNumber(data.letters.length)} نامه
        </p>
      )}
      {auth.role === "viewer" && (
        <p className="rounded-xl border border-border/60 bg-secondary/40 px-3 py-2 text-center text-[11px] text-muted-foreground">
          نقش شما «ناظر» است؛ فقط مشاهدهٔ اطلاعات مجاز است و دکمه‌های ثبت غیرفعال‌اند.
        </p>
      )}
      <div className="flex justify-center">
        <Chip className="bg-secondary text-[10px] text-muted-foreground">
          اعلان‌های ایمیل، پیامک و آپلود پیوست در تنظیمات لاوابل فعال می‌شود
        </Chip>
      </div>
    </div>
  );
}
