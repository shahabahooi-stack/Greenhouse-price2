import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bell,
  ChartNoAxesCombined,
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
import { WorkDesk } from "@/components/portal/WorkDesk";
import type { PortalAuth } from "@/components/portal/auth-context";
import type { PortalModule } from "@/integrations/supabase/roles";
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
  const [tab, setTab] = useState<TabId>("overview");
  const [data, setData] = useState<WorkdeskBundle>(emptyBundle);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError>(null);
  const [showNotifications, setShowNotifications] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const queries = await Promise.all([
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
    const firstError = queries.find((result) => result.error)?.error;
    const [
      letters,
      referrals,
      tasks,
      followUps,
      followUpLogs,
      results,
      comments,
      notifications,
      summaries,
      people,
      orgUnits,
      projects,
      matrix,
      substitutes,
    ] = queries;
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
      matrix: (matrix.data ?? []) as MatrixRow[],
      substitutes: (substitutes.data ?? []) as SubstituteRow[],
      permissions: Object.fromEntries(
        ((matrix.data ?? []) as MatrixRow[])
          .filter((row) => row.role === auth.role)
          .map((row) => [row.action, row.allowed]),
      ) as WorkdeskPermissions,
    });
    setError(firstError ? toApiError(firstError, "بارگذاری اطلاعات میز کار انجام نشد.") : null);
    setLoading(false);
  }, [auth.role]);

  useEffect(() => {
    void load();
  }, [load]);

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
      await load();
    } catch (cause) {
      setError(toApiError(cause, "خوانده‌شدن اعلان‌ها ثبت نشد."));
    }
  };

  const visibleTabs = tabs.filter((item) => !item.adminOnly || auth.role === "admin");

  return (
    <div className="space-y-4" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/70 bg-card/85 px-4 py-3 shadow-soft">
        <div className="flex flex-wrap items-center gap-1.5">
          {visibleTabs.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                data-active={tab === item.id}
                onClick={() => setTab(item.id)}
                className={cn(
                  "flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors",
                  tab === item.id
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                )}
              >
                <Icon className="size-4" />
                {item.label}
                {item.id === "referrals" && myOpenReferrals.length > 0 && (
                  <span className="rounded-full bg-amber-500/20 px-1.5 text-[10px] text-amber-800 dark:text-amber-200">
                    {faNumber(myOpenReferrals.length)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={() => void load()} aria-label="بارگذاری مجدد" disabled={loading}>
            <RefreshCw className={cn("size-4", loading && "animate-spin")} />
          </Button>
          <button
            type="button"
            onClick={() => setShowNotifications((value) => !value)}
            className="relative flex size-9 items-center justify-center rounded-xl border border-border/70 bg-background/60"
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
      </div>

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
        <LettersWorkspace auth={auth} data={data} nameOf={nameOf} refresh={load} setError={setError} />
      ) : tab === "tasks" ? (
        <TasksWorkspace auth={auth} data={data} nameOf={nameOf} refresh={load} setError={setError} />
      ) : tab === "referrals" ? (
        <ReferralsWorkspace auth={auth} data={data} nameOf={nameOf} refresh={load} setError={setError} />
      ) : tab === "followups" ? (
        <FollowUpsWorkspace auth={auth} data={data} nameOf={nameOf} refresh={load} setError={setError} />
      ) : tab === "reports" ? (
        <ReportsWorkspace auth={auth} data={data} nameOf={nameOf} />
      ) : (
        <AdminWorkspace auth={auth} data={data} nameOf={nameOf} refresh={load} setError={setError} />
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
