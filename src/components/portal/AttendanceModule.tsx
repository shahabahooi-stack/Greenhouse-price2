import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { todayIsoDate } from "@/lib/erp-operations";
import { supabase } from "@/integrations/supabase/client";
import type { PortalAuth } from "./auth-context";
import { DailyTab } from "./attendance/DailyTab";
import { LeaveTab } from "./attendance/LeaveTab";
import { ReportTab } from "./attendance/ReportTab";
import { ReviewTab } from "./attendance/ReviewTab";
import { ShiftsTab } from "./attendance/ShiftsTab";
import { useAttendanceActions } from "./attendance/useAttendanceActions";
import { Notice } from "./attendance/ui";
import {
  AttendanceLog,
  AttendanceSettings,
  currentYearMonth,
  jalaliRange,
  LeaveRequest,
  localDefaultSettings,
  Profile,
  readAllPages,
  ReportLog,
  uniqueLeaveDayCount,
} from "./attendance/shared";

type ModuleTab = "daily" | "leave" | "review" | "shifts" | "report";

export function AttendanceModule({ auth }: { auth: PortalAuth }) {
  const isAdmin = auth.role === "admin";
  const initialMonth = currentYearMonth();
  const [tab, setTab] = useState<ModuleTab>("daily");
  const [logs, setLogs] = useState<AttendanceLog[]>([]);
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [settings, setSettings] = useState<AttendanceSettings[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [reportMonth, setReportMonth] = useState(initialMonth.month);
  const [reportYear, setReportYear] = useState(initialMonth.year);
  const [reportPerson, setReportPerson] = useState("all");
  const [selectedStaff, setSelectedStaff] = useState("");
  const [draftSettings, setDraftSettings] = useState<Partial<AttendanceSettings>>(localDefaultSettings);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [nextLogs, nextLeaves, settingResult, profileResult] = await Promise.all([
        readAllPages<AttendanceLog>(async (from, to) =>
          await supabase.from("attendance_logs").select("*")
            .order("work_date", { ascending: false }).range(from, to)),
        readAllPages<LeaveRequest>(async (from, to) =>
          await supabase.from("leave_requests").select("*")
            .order("created_at", { ascending: false }).range(from, to)),
        supabase.from("employee_attendance_settings").select("*"),
        supabase.from("profiles")
          .select("user_id,display_name,email,position,status").eq("status", "active"),
      ]);
      if (settingResult.error) throw settingResult.error;
      if (profileResult.error) throw profileResult.error;
      const nextSettings = settingResult.data ?? [];
      const nextProfiles = profileResult.data ?? [];
      setLogs(nextLogs);
      setLeaves(nextLeaves);
      setSettings(nextSettings);
      setProfiles(nextProfiles);
      setSelectedStaff((current) => current || nextProfiles[0]?.user_id || "");
    } catch (cause) {
      console.error("Unable to load attendance records.", cause);
      setError("بارگیری اطلاعات انجام نشد؛ اتصال، migration حضور و غیاب یا دسترسی سامانه را بررسی کنید.");
    } finally {
      setLoading(false);
    }
  }, []);
  const actions = useAttendanceActions({ auth, load, setBusy, setError, setMessage });
  const {
    clockNote, setClockNote, leaveType, setLeaveType, leaveStart, setLeaveStart,
    leaveEnd, setLeaveEnd, leaveStartTime, setLeaveStartTime, leaveEndTime,
    setLeaveEndTime, leaveReason, setLeaveReason, substituteId, setSubstituteId,
    clock, setClock, reviewNotes, setReviewNotes, editingLogId, setEditingLogId,
    attendanceDraft, setAttendanceDraft, canEditAttendance, canDeleteAttendance,
    runClockAction, beginEditAttendance, saveAttendanceEdit, deleteAttendance,
    submitLeave, cancelLeave, reviewLeave,
  } = actions;
  const canViewAllRecords = isAdmin || canEditAttendance || canDeleteAttendance;

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, [setClock]);
  useEffect(() => {
    const row = settings.find((item) => item.user_id === selectedStaff);
    setDraftSettings(row ? { ...row } : localDefaultSettings());
  }, [settings, selectedStaff]);

  const ownLogs = useMemo(
    () => logs.filter((item) => item.user_id === auth.userId).slice(0, 8),
    [logs, auth.userId],
  );
  const todayLog = logs.find((item) => item.user_id === auth.userId && item.work_date === todayIsoDate());
  const ownLeaves = leaves.filter((item) => item.user_id === auth.userId);
  const quota = settings.find((item) => item.user_id === auth.userId)?.monthly_leave_quota_days ?? 2.5;
  const pendingLeaves = leaves.filter((item) => item.status === "pending");
  const reportRange = useMemo(() => jalaliRange(reportYear, reportMonth), [reportYear, reportMonth]);
  const currentLeaveMonthRange = useMemo(
    () => jalaliRange(initialMonth.year, initialMonth.month),
    [initialMonth.month, initialMonth.year],
  );
  const currentLeaveYearStart = useMemo(() => jalaliRange(initialMonth.year, 1).start, [initialMonth.year]);
  const currentLeaveYearEnd = useMemo(() => jalaliRange(initialMonth.year, 12).end, [initialMonth.year]);
  const reportLogs = logs.filter((item) =>
    item.work_date >= reportRange.start &&
    item.work_date <= reportRange.end &&
    (reportPerson === "all" || item.user_id === reportPerson),
  );
  const visibleReportLeaves = leaves.filter((item) =>
    item.status === "approved" &&
    item.start_date <= reportRange.end &&
    item.end_date >= reportRange.start &&
    (reportPerson === "all" || item.user_id === reportPerson),
  );
  const reportTotals = reportLogs.reduce((totals, item) => ({
    minutes: totals.minutes + item.duration_minutes,
    delay: totals.delay + item.delay_minutes,
    early: totals.early + item.early_leave_minutes,
    overtime: totals.overtime + item.overtime_minutes,
  }), { minutes: 0, delay: 0, early: 0, overtime: 0 });
  const reportLeaveDays = uniqueLeaveDayCount(
    visibleReportLeaves, reportRange, (item) => item.leave_type !== "hourly_paid",
  );
  const reportLeaveHours = visibleReportLeaves
    .filter((item) => item.leave_type === "hourly_paid")
    .reduce((sum, item) => sum + (item.total_hours ?? 0), 0);
  const monthUsedDays = uniqueLeaveDayCount(
    ownLeaves, currentLeaveMonthRange,
    (item) => item.status === "approved" && item.leave_type === "daily_paid",
  );
  const yearUsedDays = uniqueLeaveDayCount(
    ownLeaves, { start: currentLeaveYearStart, end: currentLeaveYearEnd },
    (item) => item.status === "approved" && item.leave_type === "daily_paid",
  );
  const monthHourlyUsed = ownLeaves
    .filter((item) => item.status === "approved" && item.leave_type === "hourly_paid" &&
      item.start_date >= currentLeaveMonthRange.start && item.start_date <= currentLeaveMonthRange.end)
    .reduce((sum, item) => sum + (item.total_hours ?? 0), 0);
  const yearHourlyUsed = ownLeaves
    .filter((item) => item.status === "approved" && item.leave_type === "hourly_paid" &&
      item.start_date >= currentLeaveYearStart && item.start_date <= currentLeaveYearEnd)
    .reduce((sum, item) => sum + (item.total_hours ?? 0), 0);
  const seenLeaveDays = new Set(reportLogs.map((item) => `${item.user_id}:${item.work_date}`));
  const reportDailyRows: ReportLog[] = [
    ...reportLogs,
    ...visibleReportLeaves.flatMap((request) => {
      const start = request.start_date < reportRange.start ? reportRange.start : request.start_date;
      const end = request.end_date > reportRange.end ? reportRange.end : request.end_date;
      if (request.start_date > reportRange.end || request.end_date < reportRange.start) return [];
      const days: string[] = [];
      const cursor = new Date(`${start}T00:00:00Z`);
      const last = new Date(`${end}T00:00:00Z`);
      while (cursor <= last) {
        days.push(cursor.toISOString().slice(0, 10));
        cursor.setUTCDate(cursor.getUTCDate() + 1);
      }
      return days.filter((date) => {
        const key = `${request.user_id}:${date}`;
        if (seenLeaveDays.has(key)) return false;
        seenLeaveDays.add(key);
        return true;
      }).map((date) => ({
        id: `leave-${request.id}-${date}`,
        user_id: request.user_id,
        work_date: date,
        clock_in: null,
        clock_out: null,
        duration_minutes: 0,
        delay_minutes: 0,
        early_leave_minutes: 0,
        overtime_minutes: 0,
        status: "leave",
        note: request.reason,
        created_at: request.created_at,
        updated_at: request.created_at,
        is_synthetic_leave: true,
      }));
    }),
  ].sort((left, right) => right.work_date.localeCompare(left.work_date));

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedStaff) return;
    const startTime = String(draftSettings.work_start_time ?? "");
    const endTime = String(draftSettings.work_end_time ?? "");
    if (!startTime || !endTime) {
      setError("ساعت شروع و پایان کار را وارد کنید.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    const { error: saveError } = await supabase.from("employee_attendance_settings").upsert({
      user_id: selectedStaff,
      work_start_time: startTime,
      work_end_time: endTime,
      thursday_end_time: String(draftSettings.thursday_end_time ?? "") || null,
      monthly_leave_quota_days: Number(draftSettings.monthly_leave_quota_days ?? 2.5),
      flexible_grace_minutes: Number(draftSettings.flexible_grace_minutes ?? 15),
      is_active: draftSettings.is_active ?? true,
      notes: String(draftSettings.notes ?? "").trim() || null,
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" });
    if (saveError) {
      console.error("Unable to save employee attendance settings.", saveError);
      setError("ذخیرهٔ تنظیمات شیفت انجام نشد؛ مقادیر و دسترسی را بررسی کنید.");
      setBusy(false);
      return;
    }
    setMessage("تنظیمات شیفت ذخیره شد.");
    await load();
    setBusy(false);
  }
  const staffName = (userId: string) =>
    profiles.find((person) => person.user_id === userId)?.display_name ?? "پرسنل";
  const years = Array.from({ length: 7 }, (_, index) => initialMonth.year - 5 + index);
  const currentPersianDate = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    timeZone: "Asia/Tehran", weekday: "long", day: "numeric", month: "long", year: "numeric",
  }).format(clock);
  const currentTime = new Intl.DateTimeFormat("fa-IR", {
    timeZone: "Asia/Tehran", hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).format(clock);

  return (
    <div dir="rtl" lang="fa" className="space-y-5 pb-8">
      <style>{`
        @media print {
          @page { size: A4 landscape; margin: 12mm; }
          body * { visibility: hidden !important; }
          .attendance-report, .attendance-report * { visibility: visible !important; }
          .attendance-report { position: absolute !important; inset: 0 !important; width: 100% !important; margin: 0 !important; padding: 0 !important; }
          .attendance-report .desk-panel { border: 0 !important; box-shadow: none !important; }
        }
      `}</style>
      <header className="desk-hero print:hidden">
        <div className="relative z-10 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div><p className="desk-hero-eyebrow">ثبت روزانهٔ کار و نیروی انسانی</p><h1 className="desk-hero-title mt-2">حضور، غیاب و مرخصی</h1><p className="desk-hero-sub mt-1">ثبت دقیق زمان کار؛ گزارش روشن برای پایان ماه.</p></div>
          <div className="desk-clock min-w-44"><p className="desk-clock-time" dir="ltr">{currentTime}</p><p className="desk-clock-date mt-1">{currentPersianDate}</p></div>
        </div>
      </header>
      {error && <div className="print:hidden"><Notice error>{error}</Notice></div>}
      {message && <div className="print:hidden"><Notice>{message}</Notice></div>}
      <Tabs value={tab} onValueChange={(value) => setTab(value as ModuleTab)} dir="rtl">
        <TabsList className="mb-4 flex h-auto w-full justify-start gap-1 overflow-x-auto rounded-2xl border bg-card/80 p-1.5 print:hidden">
          <TabsTrigger value="daily" className="shrink-0 rounded-xl px-3 py-2.5 text-xs sm:text-sm">ثبت تردد روزانه</TabsTrigger>
          <TabsTrigger value="leave" className="shrink-0 rounded-xl px-3 py-2.5 text-xs sm:text-sm">درخواست مرخصی</TabsTrigger>
          {isAdmin && <><TabsTrigger value="review" className="shrink-0 rounded-xl px-3 py-2.5 text-xs sm:text-sm">کارتابل بررسی مدیر{pendingLeaves.length ? ` · ${pendingLeaves.length.toLocaleString("fa-IR")}` : ""}</TabsTrigger><TabsTrigger value="shifts" className="shrink-0 rounded-xl px-3 py-2.5 text-xs sm:text-sm">شخصی‌سازی شیفت پرسنل</TabsTrigger></>}
          <TabsTrigger value="report" className="shrink-0 rounded-xl px-3 py-2.5 text-xs sm:text-sm">گزارش جامع تردد و کارکرد</TabsTrigger>
        </TabsList>
        {loading ? <div className="grid gap-4 md:grid-cols-2" aria-label="در حال بارگیری">{[0, 1].map((item) => <div key={item} className="h-56 animate-pulse rounded-3xl border bg-card/70" />)}</div> : <>
          <TabsContent value="daily" className="mt-0 space-y-5 print:hidden">
            <DailyTab todayLog={todayLog} ownLogs={ownLogs} clock={clock} clockNote={clockNote} setClockNote={setClockNote} busy={busy} runClockAction={(action) => void runClockAction(action)} />
          </TabsContent>
          <TabsContent value="leave" className="mt-0 space-y-5 print:hidden">
            <LeaveTab
              leaveType={leaveType} setLeaveType={setLeaveType} leaveStart={leaveStart} setLeaveStart={setLeaveStart}
              leaveEnd={leaveEnd} setLeaveEnd={setLeaveEnd} leaveStartTime={leaveStartTime} setLeaveStartTime={setLeaveStartTime}
              leaveEndTime={leaveEndTime} setLeaveEndTime={setLeaveEndTime} leaveReason={leaveReason} setLeaveReason={setLeaveReason}
              substituteId={substituteId} setSubstituteId={setSubstituteId} profiles={profiles} userId={auth.userId}
              ownLeaves={ownLeaves} quota={quota} monthUsedDays={monthUsedDays} yearUsedDays={yearUsedDays}
              monthHourlyUsed={monthHourlyUsed} yearHourlyUsed={yearHourlyUsed} currentYear={initialMonth.year}
              busy={busy} submitLeave={(event) => void submitLeave(event)} cancelLeave={(request) => void cancelLeave(request)}
            />
          </TabsContent>
          {isAdmin && <>
            <TabsContent value="review" className="mt-0 space-y-4 print:hidden">
              <ReviewTab pendingLeaves={pendingLeaves} busy={busy} reviewNotes={reviewNotes} setReviewNotes={setReviewNotes} reviewLeave={(request, status) => void reviewLeave(request, status)} staffName={staffName} />
            </TabsContent>
            <TabsContent value="shifts" className="mt-0 space-y-4 print:hidden">
              <ShiftsTab profiles={profiles} selectedStaff={selectedStaff} setSelectedStaff={setSelectedStaff} draftSettings={draftSettings} setDraftSettings={setDraftSettings} busy={busy} saveSettings={(event) => void saveSettings(event)} />
            </TabsContent>
          </>}
          <TabsContent value="report" className="attendance-report mt-0 print:block">
            <ReportTab
              canViewAllRecords={canViewAllRecords} reportMonth={reportMonth} setReportMonth={setReportMonth}
              reportYear={reportYear} setReportYear={setReportYear} years={years}
              reportPerson={reportPerson} setReportPerson={setReportPerson} profiles={profiles}
              reportRange={reportRange} reportDailyRows={reportDailyRows} reportTotals={reportTotals}
              reportLeaveDays={reportLeaveDays} reportLeaveHours={reportLeaveHours}
              canEditAttendance={canEditAttendance} canDeleteAttendance={canDeleteAttendance} busy={busy}
              staffName={staffName} editingLogId={editingLogId} attendanceDraft={attendanceDraft}
              setAttendanceDraft={setAttendanceDraft} beginEditAttendance={beginEditAttendance}
              saveAttendanceEdit={(log) => void saveAttendanceEdit(log)}
              deleteAttendance={(log) => void deleteAttendance(log)}
              cancelEdit={() => { setEditingLogId(null); setAttendanceDraft(null); }}
            />
          </TabsContent>
        </>}
      </Tabs>
      {!loading && <div className="flex justify-end print:hidden"><Button type="button" variant="ghost" size="sm" onClick={() => void load()} disabled={busy}><RefreshCw className="size-4" /> تازه‌سازی اطلاعات</Button></div>}
    </div>
  );
}
