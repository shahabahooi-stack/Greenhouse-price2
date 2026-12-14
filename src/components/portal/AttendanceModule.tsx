import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/store/client";
import { usePortalAuth } from "./auth-context";
import type { AppRole } from "@/integrations/supabase/roles";
import {
  formatPersianDate,
  normalizeDateDigits,
  parsePersianDate,
  todayPersianDate,
} from "@/lib/erp-operations";

type AttendanceStatus = "present" | "late" | "absent" | "leave" | "remote";
type LeaveType = "annual" | "sick" | "unpaid" | "remote" | "other";
type LeaveStatus = "pending" | "approved" | "rejected";

type AttendanceRecord = {
  id: string;
  user_id: string;
  date: string;
  check_in: string | null;
  check_out: string | null;
  status: AttendanceStatus;
  work_minutes: number | null;
  note: string | null;
};

type LeaveRequest = {
  id: string;
  user_id: string;
  leave_type: LeaveType;
  start_date: string;
  end_date: string;
  days: number;
  reason: string;
  status: LeaveStatus;
  approved_by: string | null;
  approved_at: string | null;
  admin_note: string | null;
};

type LeavePolicy = {
  id: string;
  user_id: string;
  annual_days: number;
  sick_days: number;
  work_start_time: string;
  late_threshold_minutes: number;
};

type UserRow = { user_id: string; email: string; display_name: string; role: string };

const statusLabels: Record<AttendanceStatus, string> = {
  present: "حاضر",
  late: "تأخیر",
  absent: "غایب",
  leave: "مرخصی",
  remote: "دورکار",
};

const statusTone: Record<AttendanceStatus, string> = {
  present: "text-primary",
  late: "text-amber-600",
  absent: "text-destructive",
  leave: "text-blue-600",
  remote: "text-muted-foreground",
};

const leaveTypeLabels: Record<LeaveType, string> = {
  annual: "استحقاقی",
  sick: "استعلاجی",
  unpaid: "بدون حقوق",
  remote: "دورکاری",
  other: "سایر",
};

const leaveStatusLabels: Record<LeaveStatus, string> = {
  pending: "در انتظار",
  approved: "تأیید شده",
  rejected: "رد شده",
};

const fa = (n: number) => new Intl.NumberFormat("fa-IR").format(Math.round(n));
const sel = "h-10 rounded-md border border-input bg-background px-2 text-sm";

function minutesBetween(a: string | null, b: string | null) {
  if (!a || !b) return null;
  const diff = (new Date(b).getTime() - new Date(a).getTime()) / 60000;
  return diff > 0 ? Math.round(diff) : null;
}

function daysBetween(startIso: string, endIso: string) {
  const diff = (new Date(endIso).getTime() - new Date(startIso).getTime()) / 86400000;
  return diff >= 0 ? Math.round(diff) + 1 : 0;
}

function isLate(checkInIso: string, workStart: string, threshold: number) {
  const date = new Date(checkInIso);
  const [h, m] = workStart.split(":").map(Number);
  const start = new Date(date);
  start.setHours(h || 8, (m || 0) + (threshold || 0), 0, 0);
  return date.getTime() > start.getTime();
}

export function AttendanceModule({ role }: { role: AppRole }) {
  const auth = usePortalAuth();
  const isAdmin = role === "admin" || role === "accountant";
  const [tab, setTab] = useState<"today" | "history" | "leave" | "admin">("today");

  // Today
  const [todayRecord, setTodayRecord] = useState<AttendanceRecord | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  // History
  const [history, setHistory] = useState<AttendanceRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Leave
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [policy, setPolicy] = useState<LeavePolicy | null>(null);
  const [leaveForm, setLeaveForm] = useState({
    type: "annual" as LeaveType,
    start: todayPersianDate(),
    end: todayPersianDate(),
    reason: "",
  });

  // Admin
  const [users, setUsers] = useState<UserRow[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [adminAttendance, setAdminAttendance] = useState<AttendanceRecord[]>([]);
  const [adminLeaves, setAdminLeaves] = useState<LeaveRequest[]>([]);
  const [adminPolicy, setAdminPolicy] = useState<Partial<LeavePolicy>>({});
  const [adminLoading, setAdminLoading] = useState(false);
  const [rangeFrom, setRangeFrom] = useState(persianMonthStart());
  const [rangeTo, setRangeTo] = useState(todayPersianDate());

  const loadToday = useCallback(async () => {
    if (!auth) return;
    const today = new Date().toISOString().slice(0, 10);
    const { data, error: loadError } = await supabase
      .from("attendance_records")
      .select("*")
      .eq("user_id", auth.userId)
      .eq("date", today)
      .limit(1);
    if (loadError) {
      console.error("Unable to load today's attendance.", loadError);
      return;
    }
    const rows = (data ?? []) as unknown as AttendanceRecord[];
    setTodayRecord(rows[0] ?? null);
  }, [auth]);

  const loadHistory = useCallback(async () => {
    if (!auth) return;
    setHistoryLoading(true);
    const { data, error: loadError } = await supabase
      .from("attendance_records")
      .select("*")
      .eq("user_id", auth.userId)
      .order("date", { ascending: false })
      .limit(60);
    if (loadError) console.error("Unable to load attendance history.", loadError);
    setHistory((data ?? []) as unknown as AttendanceRecord[]);
    setHistoryLoading(false);
  }, [auth]);

  const loadLeaves = useCallback(async () => {
    if (!auth) return;
    const { data, error: loadError } = await supabase
      .from("leave_requests")
      .select("*")
      .eq("user_id", auth.userId)
      .order("start_date", { ascending: false });
    if (loadError) console.error("Unable to load leave requests.", loadError);
    setLeaves((data ?? []) as unknown as LeaveRequest[]);
  }, [auth]);

  const loadPolicy = useCallback(async () => {
    if (!auth) return;
    const { data } = await supabase
      .from("leave_policies")
      .select("*")
      .eq("user_id", auth.userId)
      .limit(1);
    const rows = (data ?? []) as unknown as LeavePolicy[];
    setPolicy(rows[0] ?? null);
  }, [auth]);

  useEffect(() => {
    void loadToday();
    void loadHistory();
    void loadLeaves();
    void loadPolicy();
  }, [loadToday, loadHistory, loadLeaves, loadPolicy]);

  async function checkIn() {
    if (!auth) return;
    setBusy(true);
    setError("");
    setMsg("");
    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    const userPolicy = policy ?? defaultPolicy(auth.userId);
    const late = isLate(now, userPolicy.work_start_time, userPolicy.late_threshold_minutes);
    const { error: insertError } = await supabase.from("attendance_records").insert({
      user_id: auth.userId,
      date: today,
      check_in: now,
      check_out: null,
      status: late ? "late" : "present",
      work_minutes: null,
      note: note.trim() || null,
    });
    setBusy(false);
    if (insertError) {
      setError("ثبت ورود انجام نشد.");
      return;
    }
    setNote("");
    setMsg(late ? "ورود با تأخیر ثبت شد." : "ورود ثبت شد.");
    await loadToday();
    await loadHistory();
  }

  async function checkOut() {
    if (!auth || !todayRecord) return;
    setBusy(true);
    setError("");
    const now = new Date().toISOString();
    const minutes = minutesBetween(todayRecord.check_in, now);
    const { error: updateError } = await supabase
      .from("attendance_records")
      .update({ check_out: now, work_minutes: minutes })
      .eq("id", todayRecord.id);
    setBusy(false);
    if (updateError) {
      setError("ثبت خروج انجام نشد.");
      return;
    }
    setMsg("خروج ثبت شد.");
    await loadToday();
    await loadHistory();
  }

  async function submitLeave(event: FormEvent) {
    event.preventDefault();
    if (!auth) return;
    const start = parsePersianDate(leaveForm.start);
    const end = parsePersianDate(leaveForm.end);
    if (!start || !end) {
      setError("تاریخ‌های مرخصی معتبر نیستند.");
      return;
    }
    if (end < start) {
      setError("تاریخ پایان باید بعد از تاریخ شروع باشد.");
      return;
    }
    const days = daysBetween(start, end);
    setBusy(true);
    setError("");
    const { error: insertError } = await supabase.from("leave_requests").insert({
      user_id: auth.userId,
      leave_type: leaveForm.type,
      start_date: start,
      end_date: end,
      days,
      reason: leaveForm.reason.trim(),
      status: "pending",
      approved_by: null,
      approved_at: null,
      admin_note: null,
    });
    setBusy(false);
    if (insertError) {
      setError("ثبت درخواست مرخصی انجام نشد.");
      return;
    }
    setLeaveForm({ type: "annual", start: todayPersianDate(), end: todayPersianDate(), reason: "" });
    setMsg("درخواست مرخصی ثبت شد و در انتظار تأیید مدیر است.");
    await loadLeaves();
  }

  // Admin
  async function loadAdmin() {
    if (!isAdmin) return;
    setAdminLoading(true);
    const token = (await (async () => {
      const { data } = await supabase.auth.getSession();
      return data?.session?.access_token ?? null;
    })()) as string | null;
    // fallback: fetch session via /api/session
    let accessToken = token;
    if (!accessToken) {
      try {
        const session = await fetch("/api/session", { cache: "no-store" }).then((r) => r.json());
        accessToken = session?.session?.access_token ?? null;
      } catch {
        accessToken = null;
      }
    }
    let userList: UserRow[] = [];
    if (accessToken) {
      try {
        const result = await fetch("/api/admin/users", { headers: { Authorization: `Bearer ${accessToken}` } }).then((r) => r.json());
        userList = (result?.users ?? []).map((u: any) => ({
          user_id: u.user_id,
          email: u.email,
          display_name: u.display_name,
          role: u.role,
        }));
      } catch {
        userList = [];
      }
    }
    setUsers(userList);
    if (!selectedUserId && userList.length > 0) setSelectedUserId(userList[0]?.user_id ?? "");
    // leaves pending
    const { data: leaveData } = await supabase.from("leave_requests").select("*").order("start_date", { ascending: false });
    setAdminLeaves((leaveData ?? []) as unknown as LeaveRequest[]);
    setAdminLoading(false);
  }

  useEffect(() => {
    if (isAdmin && tab === "admin") void loadAdmin();
  }, [isAdmin, tab, loadAdmin]);

  useEffect(() => {
    if (!isAdmin || !selectedUserId) return;
    (async () => {
      const fromIso = parsePersianDate(rangeFrom);
      const toIso = parsePersianDate(rangeTo);
      let query = supabase.from("attendance_records").select("*").eq("user_id", selectedUserId).order("date", { ascending: false });
      const { data } = await query;
      let rows = (data ?? []) as unknown as AttendanceRecord[];
      if (fromIso) rows = rows.filter((r) => r.date >= fromIso);
      if (toIso) rows = rows.filter((r) => r.date <= toIso);
      setAdminAttendance(rows);
      // policy
      const { data: policyData } = await supabase.from("leave_policies").select("*").eq("user_id", selectedUserId).limit(1);
      const policies = (policyData ?? []) as unknown as LeavePolicy[];
      setAdminPolicy(policies[0] ?? { user_id: selectedUserId, annual_days: 26, sick_days: 10, work_start_time: "08:00", late_threshold_minutes: 15 });
    })();
  }, [isAdmin, selectedUserId, rangeFrom, rangeTo]);

  async function approveLeave(leave: LeaveRequest, approved: boolean, adminNote: string) {
    if (!auth) return;
    setBusy(true);
    const { error: updateError } = await supabase
      .from("leave_requests")
      .update({
        status: approved ? "approved" : "rejected",
        approved_by: auth.userId,
        approved_at: new Date().toISOString(),
        admin_note: adminNote.trim() || null,
      })
      .eq("id", leave.id);
    setBusy(false);
    if (updateError) {
      setError("تغییر وضعیت مرخصی انجام نشد.");
      return;
    }
    setMsg(approved ? "مرخصی تأیید شد." : "مرخصی رد شد.");
    await loadLeaves();
    if (isAdmin) await loadAdmin();
  }

  async function savePolicy() {
    if (!auth || !selectedUserId) return;
    setBusy(true);
    setError("");
    const payload = {
      user_id: selectedUserId,
      annual_days: Number(adminPolicy.annual_days ?? 26),
      sick_days: Number(adminPolicy.sick_days ?? 10),
      work_start_time: adminPolicy.work_start_time || "08:00",
      late_threshold_minutes: Number(adminPolicy.late_threshold_minutes ?? 15),
      updated_at: new Date().toISOString(),
    };
    // upsert by checking existence
    const { data: existing } = await supabase.from("leave_policies").select("id").eq("user_id", selectedUserId).limit(1);
    const rows = (existing ?? []) as { id: string }[];
    let resultError: any = null;
    if (rows.length > 0) {
      const { error } = await supabase.from("leave_policies").update(payload).eq("user_id", selectedUserId);
      resultError = error;
    } else {
      const { error } = await supabase.from("leave_policies").insert({ id: crypto.randomUUID(), ...payload });
      resultError = error;
    }
    setBusy(false);
    if (resultError) {
      setError("ذخیرهٔ تنظیمات حضور انجام نشد.");
      return;
    }
    setMsg("تنظیمات حضور و مرخصی این کاربر ذخیره شد.");
  }

  async function deleteAttendance(record: AttendanceRecord) {
    if (!window.confirm("این رکورد حضور حذف شود؟")) return;
    const { error: deleteError } = await supabase.from("attendance_records").delete().eq("id", record.id);
    if (deleteError) {
      setError("حذف رکورد انجام نشد.");
      return;
    }
    setMsg("رکورد حذف شد.");
    await loadToday();
    await loadHistory();
    if (isAdmin && selectedUserId) {
      const { data } = await supabase.from("attendance_records").select("*").eq("user_id", selectedUserId).order("date", { ascending: false });
      setAdminAttendance((data ?? []) as unknown as AttendanceRecord[]);
    }
  }

  const usedAnnual = leaves
    .filter((l) => l.leave_type === "annual" && l.status === "approved")
    .reduce((s, l) => s + (l.days || 0), 0);
  const usedSick = leaves
    .filter((l) => l.leave_type === "sick" && l.status === "approved")
    .reduce((s, l) => s + (l.days || 0), 0);

  const monthlySummary = useMemo(() => {
    const map = new Map<string, { present: number; late: number; absent: number; minutes: number }>();
    for (const r of history) {
      const month = r.date.slice(0, 7);
      const cur = map.get(month) ?? { present: 0, late: 0, absent: 0, minutes: 0 };
      if (r.status === "present") cur.present += 1;
      if (r.status === "late") cur.late += 1;
      if (r.status === "absent") cur.absent += 1;
      if (r.work_minutes) cur.minutes += r.work_minutes;
      map.set(month, cur);
    }
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [history]);

  if (!auth) {
    return <p className="p-8 text-center text-sm text-muted-foreground">در حال بررسی دسترسی…</p>;
  }

  return (
    <div className="space-y-4" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">حضور و غیاب و مرخصی</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            ثبت ورود و خروج، درخواست مرخصی و گزارش حضور برای هر کاربر؛ مدیر می‌تواند تنظیمات و تأییدها را شخصی‌سازی کند.
          </p>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {error}
        </p>
      )}
      {msg && <p role="status" className="rounded-lg border bg-secondary/50 p-3 text-sm">{msg}</p>}

      <div className="flex flex-wrap gap-1">
        {[
          { key: "today", label: "ثبت حضور امروز" },
          { key: "history", label: "تاریخچهٔ من" },
          { key: "leave", label: "مرخصی‌ها" },
          ...(isAdmin ? [{ key: "admin", label: "مدیریت و گزارش" }] : []),
        ].map((item) => (
          <Button
            key={item.key}
            size="sm"
            variant={tab === item.key ? "default" : "outline"}
            onClick={() => setTab(item.key as any)}
          >
            {item.label}
          </Button>
        ))}
      </div>

      {tab === "today" && (
        <div className="space-y-4">
          <div className="rounded-xl border bg-card p-4">
            <p className="text-sm font-semibold">وضعیت امروز: {formatPersianDate(new Date().toISOString().slice(0, 10))}</p>
            {todayRecord ? (
              <div className="mt-3 space-y-2 text-sm">
                <p>
                  ورود: <span className="font-semibold" dir="ltr">{todayRecord.check_in ? new Date(todayRecord.check_in).toLocaleTimeString("fa-IR") : "—"}</span>
                  {" · "}
                  خروج: <span className="font-semibold" dir="ltr">{todayRecord.check_out ? new Date(todayRecord.check_out).toLocaleTimeString("fa-IR") : "ثبت نشده"}</span>
                </p>
                <p>
                  وضعیت: <span className={statusTone[todayRecord.status]}>{statusLabels[todayRecord.status]}</span>
                  {todayRecord.work_minutes != null && ` · مدت کار: ${fa(todayRecord.work_minutes)} دقیقه`}
                </p>
                {todayRecord.note && <p className="text-muted-foreground">یادداشت: {todayRecord.note}</p>}
                {!todayRecord.check_out && (
                  <Button onClick={() => void checkOut()} disabled={busy}>
                    {busy ? "در حال ثبت…" : "ثبت خروج"}
                  </Button>
                )}
                <Button variant="ghost" size="sm" onClick={() => void deleteAttendance(todayRecord)}>
                  حذف رکورد امروز
                </Button>
              </div>
            ) : (
              <div className="mt-3 space-y-2">
                <label className="block text-sm font-medium">
                  یادداشت (اختیاری)
                  <Input value={note} onChange={(event) => setNote(event.target.value)} placeholder="مثلاً کار در محل پروژه" />
                </label>
                <Button onClick={() => void checkIn()} disabled={busy}>
                  {busy ? "در حال ثبت…" : "ثبت ورود"}
                </Button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            <div className="rounded-xl border bg-card p-3">
              <p className="text-xs text-muted-foreground">Present (این ماه)</p>
              <p className="mt-1 text-lg font-bold text-primary">
                {fa(history.filter((r) => formatPersianDate(r.date).slice(0, 7) === todayPersianDate().slice(0, 7) && (r.status === "present" || r.status === "late")).length)}
              </p>
            </div>
            <div className="rounded-xl border bg-card p-3">
              <p className="text-xs text-muted-foreground">تأخیر (این ماه)</p>
              <p className="mt-1 text-lg font-bold text-amber-600">
                {fa(history.filter((r) => formatPersianDate(r.date).slice(0, 7) === todayPersianDate().slice(0, 7) && r.status === "late").length)}
              </p>
            </div>
            <div className="rounded-xl border bg-card p-3">
              <p className="text-xs text-muted-foreground">ساعت کار این ماه</p>
              <p className="mt-1 text-lg font-bold">
                {fa(history.filter((r) => formatPersianDate(r.date).slice(0, 7) === todayPersianDate().slice(0, 7)).reduce((s, r) => s + (r.work_minutes ?? 0), 0))} دقیقه
              </p>
            </div>
            <div className="rounded-xl border bg-card p-3">
              <p className="text-xs text-muted-foreground">مرخصی تأییدشده (روز)</p>
              <p className="mt-1 text-lg font-bold text-blue-600">{fa(usedAnnual + usedSick)}</p>
            </div>
          </div>
        </div>
      )}

      {tab === "history" && (
        <div className="space-y-3">
          {monthlySummary.length > 0 && (
            <div className="overflow-x-auto rounded-xl border bg-card">
              <table className="w-full text-sm">
                <thead className="bg-secondary/50 text-xs">
                  <tr>{["ماه", "حاضر", "تأخیر", "غایب", "دقایق کار"].map((h) => <th key={h} className="p-2 text-right">{h}</th>)}</tr>
                </thead>
                <tbody>
                  {monthlySummary.map(([month, v]) => (
                    <tr key={month} className="border-t">
                      <td className="p-2">{month}</td>
                      <td className="p-2 text-primary">{fa(v.present)}</td>
                      <td className="p-2 text-amber-600">{fa(v.late)}</td>
                      <td className="p-2 text-destructive">{fa(v.absent)}</td>
                      <td className="p-2">{fa(v.minutes)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {historyLoading ? (
            <p className="p-4 text-center text-sm text-muted-foreground">در حال بارگیری…</p>
          ) : history.length === 0 ? (
            <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">هنوز رکورد حضوری ثبت نشده است.</p>
          ) : (
            <div className="overflow-x-auto rounded-xl border bg-card">
              <table className="w-full text-sm">
                <thead className="bg-secondary/50 text-xs">
                  <tr>{["تاریخ", "ورود", "خروج", "وضعیت", "دقایق", "یادداشت", ""].map((h) => <th key={h} className="p-2 text-right">{h}</th>)}</tr>
                </thead>
                <tbody>
                  {history.map((r) => (
                    <tr key={r.id} className="border-t">
                      <td className="p-2 whitespace-nowrap">{formatPersianDate(r.date)}</td>
                      <td className="p-2" dir="ltr">{r.check_in ? new Date(r.check_in).toLocaleTimeString("fa-IR") : "—"}</td>
                      <td className="p-2" dir="ltr">{r.check_out ? new Date(r.check_out).toLocaleTimeString("fa-IR") : "—"}</td>
                      <td className={`p-2 ${statusTone[r.status]}`}>{statusLabels[r.status]}</td>
                      <td className="p-2">{r.work_minutes != null ? fa(r.work_minutes) : "—"}</td>
                      <td className="p-2 text-xs">{r.note ?? ""}</td>
                      <td className="p-2">
                        <Button size="sm" variant="ghost" onClick={() => void deleteAttendance(r)}>حذف</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === "leave" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            <div className="rounded-xl border bg-card p-3">
              <p className="text-xs text-muted-foreground">سالانهٔ مجاز</p>
              <p className="mt-1 text-lg font-bold">{fa(policy?.annual_days ?? 0)} روز</p>
            </div>
            <div className="rounded-xl border bg-card p-3">
              <p className="text-xs text-muted-foreground">سالانهٔ استفاده‌شده</p>
              <p className="mt-1 text-lg font-bold text-destructive">{fa(usedAnnual)} روز</p>
            </div>
            <div className="rounded-xl border bg-card p-3">
              <p className="text-xs text-muted-foreground">استعلاجی مجاز</p>
              <p className="mt-1 text-lg font-bold">{fa(policy?.sick_days ?? 0)} روز</p>
            </div>
            <div className="rounded-xl border bg-card p-3">
              <p className="text-xs text-muted-foreground">استعلاجی استفاده‌شده</p>
              <p className="mt-1 text-lg font-bold text-destructive">{fa(usedSick)} روز</p>
            </div>
          </div>

          <form onSubmit={submitLeave} className="grid gap-2 rounded-xl border bg-card p-3 md:grid-cols-4">
            <select className={sel} value={leaveForm.type} onChange={(e) => setLeaveForm((f) => ({ ...f, type: e.target.value as LeaveType }))}>
              {Object.entries(leaveTypeLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <Input inputMode="numeric" value={leaveForm.start} onChange={(e) => setLeaveForm((f) => ({ ...f, start: e.target.value }))} placeholder="از تاریخ ۱۴۰۵/۰۹/۰۱" />
            <Input inputMode="numeric" value={leaveForm.end} onChange={(e) => setLeaveForm((f) => ({ ...f, end: e.target.value }))} placeholder="تا تاریخ ۱۴۰۵/۰۹/۰۳" />
            <Input value={leaveForm.reason} onChange={(e) => setLeaveForm((f) => ({ ...f, reason: e.target.value }))} placeholder="دلیل مرخصی" />
            <Button type="submit" disabled={busy || !leaveForm.reason.trim()}>
              {busy ? "در حال ثبت…" : "ثبت درخواست مرخصی"}
            </Button>
          </form>

          {leaves.length === 0 ? (
            <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">درخواست مرخصی ثبت نشده است.</p>
          ) : (
            <div className="overflow-x-auto rounded-xl border bg-card">
              <table className="w-full text-sm">
                <thead className="bg-secondary/50 text-xs">
                  <tr>{["نوع", "از", "تا", "روز", "دلیل", "وضعیت", "یادداشت مدیر"].map((h) => <th key={h} className="p-2 text-right">{h}</th>)}</tr>
                </thead>
                <tbody>
                  {leaves.map((l) => (
                    <tr key={l.id} className="border-t">
                      <td className="p-2">{leaveTypeLabels[l.leave_type]}</td>
                      <td className="p-2 whitespace-nowrap">{formatPersianDate(l.start_date)}</td>
                      <td className="p-2 whitespace-nowrap">{formatPersianDate(l.end_date)}</td>
                      <td className="p-2">{fa(l.days)}</td>
                      <td className="p-2 text-xs">{l.reason}</td>
                      <td className={`p-2 ${l.status === "approved" ? "text-primary" : l.status === "rejected" ? "text-destructive" : "text-amber-600"}`}>
                        {leaveStatusLabels[l.status]}
                      </td>
                      <td className="p-2 text-xs">{l.admin_note ?? ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === "admin" && isAdmin && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-3">
            <label className="text-sm font-medium">
              کاربر:
              <select
                className={sel}
                value={selectedUserId}
                onChange={(e) => setSelectedUserId(e.target.value)}
              >
                {users.map((u) => (
                  <option key={u.user_id} value={u.user_id}>
                    {u.display_name} — {u.email} ({u.role})
                  </option>
                ))}
              </select>
            </label>
            <Input className="w-32" inputMode="numeric" value={rangeFrom} onChange={(e) => setRangeFrom(e.target.value)} placeholder="از ۱۴۰۵/۰۹/۰۱" />
            <Input className="w-32" inputMode="numeric" value={rangeTo} onChange={(e) => setRangeTo(e.target.value)} placeholder="تا ۱۴۰۵/۰۹/۳۰" />
          </div>

          <div className="grid gap-2 rounded-xl border bg-card p-3 md:grid-cols-4">
            <Input
              type="number"
              min="0"
              value={adminPolicy.annual_days ?? ""}
              onChange={(e) => setAdminPolicy((p) => ({ ...p, annual_days: Number(e.target.value) }))}
              placeholder="روز مرخصی سالانه"
            />
            <Input
              type="number"
              min="0"
              value={adminPolicy.sick_days ?? ""}
              onChange={(e) => setAdminPolicy((p) => ({ ...p, sick_days: Number(e.target.value) }))}
              placeholder="روز مرخصی استعلاجی"
            />
            <Input
              value={adminPolicy.work_start_time ?? ""}
              onChange={(e) => setAdminPolicy((p) => ({ ...p, work_start_time: e.target.value }))}
              placeholder="ساعت شروع کار (۰۸:۰۰)"
            />
            <Input
              type="number"
              min="0"
              value={adminPolicy.late_threshold_minutes ?? ""}
              onChange={(e) => setAdminPolicy((p) => ({ ...p, late_threshold_minutes: Number(e.target.value) }))}
              placeholder="آستانهٔ تأخیر (دقیقه)"
            />
            <Button onClick={() => void savePolicy()} disabled={busy || !selectedUserId}>
              {busy ? "در حال ذخیره…" : "ذخیرهٔ تنظیمات این کاربر"}
            </Button>
          </div>

          <h3 className="text-sm font-bold">حضور کاربر انتخاب‌شده</h3>
          {adminLoading ? (
            <p className="p-4 text-center text-sm text-muted-foreground">در حال بارگیری…</p>
          ) : adminAttendance.length === 0 ? (
            <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">رکوردی در این بازه نیست.</p>
          ) : (
            <div className="overflow-x-auto rounded-xl border bg-card">
              <table className="w-full text-sm">
                <thead className="bg-secondary/50 text-xs">
                  <tr>{["تاریخ", "ورود", "خروج", "وضعیت", "دقایق", "یادداشت", ""].map((h) => <th key={h} className="p-2 text-right">{h}</th>)}</tr>
                </thead>
                <tbody>
                  {adminAttendance.map((r) => (
                    <tr key={r.id} className="border-t">
                      <td className="p-2 whitespace-nowrap">{formatPersianDate(r.date)}</td>
                      <td className="p-2" dir="ltr">{r.check_in ? new Date(r.check_in).toLocaleTimeString("fa-IR") : "—"}</td>
                      <td className="p-2" dir="ltr">{r.check_out ? new Date(r.check_out).toLocaleTimeString("fa-IR") : "—"}</td>
                      <td className={`p-2 ${statusTone[r.status]}`}>{statusLabels[r.status]}</td>
                      <td className="p-2">{r.work_minutes != null ? fa(r.work_minutes) : "—"}</td>
                      <td className="p-2 text-xs">{r.note ?? ""}</td>
                      <td className="p-2">
                        <Button size="sm" variant="ghost" onClick={() => void deleteAttendance(r)}>حذف</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <h3 className="text-sm font-bold">درخواست‌های مرخصی (همهٔ کاربران)</h3>
          {adminLeaves.length === 0 ? (
            <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">درخواستی ثبت نشده است.</p>
          ) : (
            <div className="overflow-x-auto rounded-xl border bg-card">
              <table className="w-full text-sm">
                <thead className="bg-secondary/50 text-xs">
                  <tr>{["کاربر", "نوع", "از", "تا", "روز", "دلیل", "وضعیت", "عملیات"].map((h) => <th key={h} className="p-2 text-right">{h}</th>)}</tr>
                </thead>
                <tbody>
                  {adminLeaves.map((l) => {
                    const user = users.find((u) => u.user_id === l.user_id);
                    return (
                      <tr key={l.id} className="border-t">
                        <td className="p-2 text-xs">{user?.display_name ?? l.user_id.slice(0, 8)}</td>
                        <td className="p-2">{leaveTypeLabels[l.leave_type]}</td>
                        <td className="p-2 whitespace-nowrap">{formatPersianDate(l.start_date)}</td>
                        <td className="p-2 whitespace-nowrap">{formatPersianDate(l.end_date)}</td>
                        <td className="p-2">{fa(l.days)}</td>
                        <td className="p-2 text-xs">{l.reason}</td>
                        <td className={`p-2 ${l.status === "approved" ? "text-primary" : l.status === "rejected" ? "text-destructive" : "text-amber-600"}`}>
                          {leaveStatusLabels[l.status]}
                        </td>
                        <td className="p-2">
                          {l.status === "pending" && (
                            <div className="flex gap-1">
                              <Button size="sm" onClick={() => void approveLeave(l, true, "")}>تأیید</Button>
                              <Button size="sm" variant="outline" onClick={() => void approveLeave(l, false, "")}>رد</Button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function defaultPolicy(userId: string): LeavePolicy {
  return {
    id: userId,
    user_id: userId,
    annual_days: 26,
    sick_days: 10,
    work_start_time: "08:00",
    late_threshold_minutes: 15,
  };
}

function persianMonthStart() {
  const now = todayPersianDate();
  const [y, m] = now.split("/");
  return `${y}/${m}/01`;
}
