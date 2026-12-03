import { useMemo } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PortalAuth } from "@/components/portal/auth-context";
import { canManageRecord } from "@/integrations/supabase/roles";
import {
  canDo,
  chainStats,
  faDate,
  faNumber,
  isPast,
  letterKindLabels,
  letterStatusLabels,
  openReferralStatuses,
  referralDwellDays,
  taskStatusLabels,
  type LetterRow,
  type ReferralRow,
  type TaskRow,
} from "@/lib/workdesk";
import type { WorkdeskBundle } from "./WorkDeskCenter";
import { deleteRecord, toApiError, type ApiError } from "./api";
import { Chip, DeleteButton, Empty, Panel, Stat } from "./ui";

export function ReportsWorkspace({
  auth,
  data,
  nameOf,
  refresh,
  setError,
}: {
  auth: PortalAuth;
  data: WorkdeskBundle;
  nameOf: (id: string | null | undefined) => string;
  refresh: () => Promise<void>;
  setError: (error: ApiError) => void;
}) {
  const canSeeAll = canDo(data.permissions, auth.role, "reports.view_all");
  const canDelete = canManageRecord(
    auth.role,
    "workdesk",
    auth.permissions,
    auth.recordPermissions,
    "delete",
  );

  /* حذف مستقیم از گزارش، تا برای پاک‌کردن یک ردیف اشتباه لازم نباشد تب عوض شود */
  const remove = async (table: "official_letters" | "desk_tasks", id: string) => {
    if (!canDelete) return;
    try {
      await deleteRecord(table, id);
      await refresh();
    } catch (cause) {
      setError(toApiError(cause, "حذف از گزارش انجام نشد."));
    }
  };

  const workload = useMemo(() => {
    const rows = data.people
      .filter((person) => person.status === "active")
      .map((person) => {
        const tasks = data.tasks.filter((task) => task.assignee_id === person.user_id);
        const referrals = data.referrals.filter(
          (referral) => referral.to_user_id === person.user_id && openReferralStatuses.includes(referral.status),
        );
        return {
          userId: person.user_id,
          name: person.display_name || person.email,
          openTasks: tasks.filter((task) => task.status !== "done").length,
          lateTasks: tasks.filter((task) => task.status !== "done" && isPast(task.due_date)).length,
          openReferrals: referrals.length,
          lateReferrals: referrals.filter((referral) => isPast(referral.due_date)).length,
          avgDwell: (() => {
            const done = data.referrals.filter((referral) => referral.to_user_id === person.user_id);
            if (!done.length) return 0;
            return Math.round(done.reduce((sum, referral) => sum + referralDwellDays(referral), 0) / done.length);
          })(),
        };
      });
    return canSeeAll ? rows : rows.filter((row) => row.userId === auth.userId);
  }, [auth.userId, canSeeAll, data.people, data.referrals, data.tasks]);

  const overdueLetters = data.letters.filter(
    (letter) => isPast(letter.due_date) && !["archived", "voided", "resolved"].includes(letter.status),
  );
  const overdueTasks = data.tasks.filter((task) => task.status !== "done" && isPast(task.due_date));
  const openReferrals = data.referrals.filter((referral) => openReferralStatuses.includes(referral.status));

  const byKind = (["incoming", "outgoing", "internal"] as const).map((kind) => ({
    kind,
    count: data.letters.filter((letter) => letter.letter_kind === kind).length,
  }));
  const byStatus = Object.keys(letterStatusLabels).map((status) => ({
    status,
    count: data.letters.filter((letter) => letter.status === status).length,
  }));

  const byProject = useMemo(() => {
    return data.projects
      .map((project) => ({
        name: project.name,
        letters: data.letters.filter((letter) => letter.project_id === project.id).length,
        tasks: data.tasks.filter((task) => task.project_id === project.id).length,
        openFollowUps: data.followUps.filter((item) => item.target_kind === "project" && item.target_id === project.id && item.status === "open").length,
      }))
      .filter((row) => row.letters + row.tasks + row.openFollowUps > 0)
      .sort((a, b) => b.letters + b.tasks - (a.letters + a.tasks))
      .slice(0, 12);
  }, [data.followUps, data.letters, data.projects, data.tasks]);

  const exportCsv = () => {
    const header = ["نام", "کار باز", "کار دیرکرد", "ارجاع باز", "ارجاع دیرکرد", "میانگین ماندگاری (روز)"];
    const lines = workload.map((row) =>
      [row.name, row.openTasks, row.lateTasks, row.openReferrals, row.lateReferrals, row.avgDwell].join(","),
    );
    const csv = `\uFEFF${[header.join(","), ...lines].join("\n")}`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "workdesk-workload.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="نامه‌های ثبت‌شده" value={faNumber(data.letters.length)} />
        <Stat label="ارجاع باز" value={faNumber(openReferrals.length)} tone="text-amber-600 dark:text-amber-300" />
        <Stat label="کارهای دیرکرد" value={faNumber(overdueTasks.length)} tone="text-destructive" />
        <Stat label="نامه‌های دیرکرد" value={faNumber(overdueLetters.length)} tone="text-destructive" />
      </div>

      {!canSeeAll && (
        <p className="rounded-xl border border-border/60 bg-secondary/40 px-3 py-2 text-[11px] text-muted-foreground">
          نمای گزارش کل برای نقش شما فعال نیست؛ فقط آمار خودتان نمایش داده می‌شود.
        </p>
      )}

      <Panel
        title="بار کاری هر نفر"
        subtitle="کار و ارجاع باز، دیرکرد و میانگین ماندگاری"
        actions={
          <Button size="sm" variant="outline" className="gap-1.5 rounded-xl" onClick={exportCsv}>
            <Download className="size-4" /> CSV
          </Button>
        }
      >
        {workload.length === 0 ? (
          <Empty>داده‌ای برای نمایش نیست.</Empty>
        ) : (
          <div className="max-h-[45vh] overflow-auto rounded-xl border border-border/60">
            <table className="w-full min-w-[640px] text-right text-xs">
              <thead className="sticky top-0 bg-secondary/80 backdrop-blur">
                <tr className="text-muted-foreground">
                  <th className="px-3 py-2 font-semibold">نام</th>
                  <th className="px-3 py-2 font-semibold">کار باز</th>
                  <th className="px-3 py-2 font-semibold">کار دیرکرد</th>
                  <th className="px-3 py-2 font-semibold">ارجاع باز</th>
                  <th className="px-3 py-2 font-semibold">ارجاع دیرکرد</th>
                  <th className="px-3 py-2 font-semibold">میانگین ماندگاری</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {workload.map((row) => (
                  <tr key={row.userId}>
                    <td className="px-3 py-2 font-semibold">{row.name}</td>
                    <td className="px-3 py-2 tabular-nums">{faNumber(row.openTasks)}</td>
                    <td className="px-3 py-2 tabular-nums text-destructive">{faNumber(row.lateTasks)}</td>
                    <td className="px-3 py-2 tabular-nums">{faNumber(row.openReferrals)}</td>
                    <td className="px-3 py-2 tabular-nums text-destructive">{faNumber(row.lateReferrals)}</td>
                    <td className="px-3 py-2 tabular-nums">{faNumber(row.avgDwell)} روز</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="نامه‌ها بر اساس نوع و وضعیت">
          <div className="flex flex-wrap gap-1.5">
            {byKind.map((row) => (
              <Chip key={row.kind} className="bg-primary/10 text-primary">
                {letterKindLabels[row.kind]}: {faNumber(row.count)}
              </Chip>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {byStatus.map((row) => (
              <Chip key={row.status}>
                {letterStatusLabels[row.status as keyof typeof letterStatusLabels]}: {faNumber(row.count)}
              </Chip>
            ))}
          </div>
        </Panel>

        <Panel title="نامه‌های دیرکرد" subtitle="حذف ردیف اشتباه همان‌جا انجام می‌شود">
          {overdueLetters.length === 0 ? (
            <Empty>نامهٔ دیرکردی وجود ندارد.</Empty>
          ) : (
            <ul className="max-h-48 space-y-1 overflow-y-auto text-xs">
              {overdueLetters.slice(0, 20).map((letter) => (
                <li key={letter.id} className="flex items-center justify-between gap-2 rounded-lg bg-destructive/5 px-2 py-1">
                  <span className="shrink-0 font-mono text-[11px]" dir="ltr">
                    {letter.letter_number}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{letter.subject}</span>
                  <span className="shrink-0 text-destructive">{faDate(letter.due_date)}</span>
                  {canDelete && (
                    <DeleteButton label="حذف نامه" onConfirm={() => remove("official_letters", letter.id)} />
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel title="کارهای دیرکرد" subtitle="مستقیماً از گزارش قابل حذف است">
        {overdueTasks.length === 0 ? (
          <Empty>کار دیرکردی وجود ندارد.</Empty>
        ) : (
          <ul className="max-h-48 space-y-1 overflow-y-auto text-xs">
            {overdueTasks.slice(0, 20).map((task) => (
              <li key={task.id} className="flex items-center justify-between gap-2 rounded-lg bg-destructive/5 px-2 py-1">
                <span className="min-w-0 flex-1 truncate">{task.title}</span>
                <span className="shrink-0 text-muted-foreground">{nameOf(task.assignee_id)}</span>
                <span className="shrink-0 text-destructive">{faDate(task.due_date)}</span>
                {canDelete && (
                  <DeleteButton label="حذف کار" onConfirm={() => remove("desk_tasks", task.id)} />
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="پروندهٔ پروژه‌ها" subtitle="نامه، کار و پیگیری باز به‌تفکیک پروژه">
        {byProject.length === 0 ? (
          <Empty>پروژه‌ای با فعالیت مرتبط پیدا نشد.</Empty>
        ) : (
          <div className="max-h-56 overflow-auto rounded-xl border border-border/60">
            <table className="w-full min-w-[480px] text-right text-xs">
              <thead className="sticky top-0 bg-secondary/80 backdrop-blur">
                <tr className="text-muted-foreground">
                  <th className="px-3 py-2 font-semibold">پروژه</th>
                  <th className="px-3 py-2 font-semibold">نامه</th>
                  <th className="px-3 py-2 font-semibold">کار</th>
                  <th className="px-3 py-2 font-semibold">پیگیری باز</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {byProject.map((row) => (
                  <tr key={row.name}>
                    <td className="px-3 py-2">{row.name}</td>
                    <td className="px-3 py-2 tabular-nums">{faNumber(row.letters)}</td>
                    <td className="px-3 py-2 tabular-nums">{faNumber(row.tasks)}</td>
                    <td className="px-3 py-2 tabular-nums">{faNumber(row.openFollowUps)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <CyclePanel referrals={data.referrals} tasks={data.tasks} letters={data.letters} nameOf={nameOf} />
    </div>
  );
}

function CyclePanel({
  referrals,
  letters,
  nameOf,
}: {
  referrals: ReferralRow[];
  tasks: TaskRow[];
  letters: LetterRow[];
  nameOf: (id: string | null | undefined) => string;
}) {
  const chains = letters
    .map((letter) => {
      const chain = referrals.filter((referral) => referral.letter_id === letter.id);
      return { letter, stats: chainStats(chain), chain };
    })
    .filter((row) => row.chain.length > 0)
    .sort((a, b) => b.stats.totalDays - a.stats.totalDays)
    .slice(0, 8);

  return (
    <Panel title="طولانی‌ترین زنجیره‌ها" subtitle="مدت چرخه، تعداد دست‌به‌دست‌شدن و برگشت">
      {chains.length === 0 ? (
        <Empty>زنجیرهٔ ارجاعی ثبت نشده است.</Empty>
      ) : (
        <ul className="space-y-1.5 text-xs">
          {chains.map(({ letter, stats, chain }) => (
            <li key={letter.id} className="rounded-xl border border-border/60 bg-card/60 px-3 py-2">
              <p className="font-semibold">
                <span className="font-mono text-[11px]" dir="ltr">
                  {letter.letter_number}
                </span>{" "}
                — {letter.subject}
              </p>
              <p className="mt-1 flex flex-wrap gap-1.5 text-[10px] text-muted-foreground">
                <Chip>{faNumber(stats.handoffs)} گام</Chip>
                <Chip>{faNumber(stats.returns)} برگشت</Chip>
                <Chip>{faNumber(stats.open)} باز</Chip>
                <Chip>{faNumber(stats.totalDays)} روز</Chip>
                <Chip>
                  آخرین: {nameOf(chain[chain.length - 1]?.to_user_id)}
                </Chip>
                <Chip>{taskStatusLabels["in_progress"]}</Chip>
              </p>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
