import { useState, type Dispatch, type FormEvent, type SetStateAction } from "react";
import { supabase } from "@/integrations/supabase/client";
import { canManageRecord } from "@/integrations/supabase/roles";
import type { PortalAuth } from "../auth-context";
import type { AttendanceDraft, AttendanceLog, LeaveRequest } from "./shared";
import { faDate, tehranDateTime, timeInputValue } from "./shared";
import { todayIsoDate } from "@/lib/erp-operations";

export function useAttendanceActions({
  auth,
  load,
  setBusy,
  setError,
  setMessage,
}: {
  auth: PortalAuth;
  load: () => Promise<void>;
  setBusy: Dispatch<SetStateAction<boolean>>;
  setError: Dispatch<SetStateAction<string>>;
  setMessage: Dispatch<SetStateAction<string>>;
}) {
  const [clockNote, setClockNote] = useState("");
  const [leaveType, setLeaveType] = useState("daily_paid");
  const [leaveStart, setLeaveStart] = useState(todayIsoDate());
  const [leaveEnd, setLeaveEnd] = useState(todayIsoDate());
  const [leaveStartTime, setLeaveStartTime] = useState("");
  const [leaveEndTime, setLeaveEndTime] = useState("");
  const [leaveReason, setLeaveReason] = useState("");
  const [substituteId, setSubstituteId] = useState("");
  const [clock, setClock] = useState(new Date());
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [editingLogId, setEditingLogId] = useState<string | null>(null);
  const [attendanceDraft, setAttendanceDraft] = useState<AttendanceDraft | null>(null);
  const canEditAttendance = canManageRecord(
    auth.role,
    "attendance",
    auth.permissions,
    auth.recordPermissions,
    "edit",
  );
  const canDeleteAttendance = canManageRecord(
    auth.role,
    "attendance",
    auth.permissions,
    auth.recordPermissions,
    "delete",
  );

  async function runClockAction(action: "in" | "out") {
    setBusy(true);
    setError("");
    setMessage("");
    const result =
      action === "in"
        ? await supabase.rpc(
            "attendance_clock_in",
            clockNote.trim() ? { p_note: clockNote.trim() } : {},
          )
        : await supabase.rpc("attendance_clock_out");
    if (result.error) {
      console.error("Attendance clock action failed.", result.error);
      setError(action === "in" ? "ثبت ورود انجام نشد؛ دوباره تلاش کنید." : "ثبت خروج انجام نشد؛ دوباره تلاش کنید.");
      setBusy(false);
      return;
    }
    setMessage(action === "in" ? "ورود شما با موفقیت ثبت شد." : "خروج شما با موفقیت ثبت شد.");
    setClockNote("");
    await load();
    setBusy(false);
  }

  function beginEditAttendance(log: AttendanceLog) {
    setEditingLogId(log.id);
    setAttendanceDraft({
      work_date: log.work_date,
      clock_in: timeInputValue(log.clock_in),
      clock_out: timeInputValue(log.clock_out),
      note: log.note ?? "",
      status: log.status,
    });
    setError("");
    setMessage("");
  }

  async function saveAttendanceEdit(log: AttendanceLog) {
    if (!attendanceDraft || !canEditAttendance) return;
    if (!attendanceDraft.work_date) {
      setError("تاریخ تردد را انتخاب کنید.");
      return;
    }
    const clockIn = tehranDateTime(attendanceDraft.work_date, attendanceDraft.clock_in);
    const clockOut = tehranDateTime(attendanceDraft.work_date, attendanceDraft.clock_out);
    if (clockIn && clockOut && new Date(clockOut) <= new Date(clockIn)) {
      setError("ساعت خروج باید بعد از ساعت ورود باشد.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    const { error: updateError } = await supabase
      .from("attendance_logs")
      .update({
        work_date: attendanceDraft.work_date,
        clock_in: clockIn,
        clock_out: clockOut,
        note: attendanceDraft.note.trim() || null,
        status: attendanceDraft.status,
      })
      .eq("id", log.id);
    if (updateError) {
      console.error("Unable to edit attendance record.", updateError);
      setError("ویرایش تردد انجام نشد؛ مجوز یا زمان‌های انتخابی را بررسی کنید.");
      setBusy(false);
      return;
    }
    setEditingLogId(null);
    setAttendanceDraft(null);
    setMessage("رکورد تردد و محاسبات آن به‌روزرسانی شد.");
    await load();
    setBusy(false);
  }

  async function deleteAttendance(log: AttendanceLog) {
    if (!canDeleteAttendance || !window.confirm(`رکورد تردد ${faDate(log.work_date)} حذف شود؟`)) return;
    setBusy(true);
    setError("");
    setMessage("");
    const { error: deleteError } = await supabase
      .from("attendance_logs")
      .delete()
      .eq("id", log.id);
    if (deleteError) {
      console.error("Unable to delete attendance record.", deleteError);
      setError("حذف تردد انجام نشد؛ مجوز حذف را بررسی کنید.");
      setBusy(false);
      return;
    }
    if (editingLogId === log.id) {
      setEditingLogId(null);
      setAttendanceDraft(null);
    }
    setMessage("رکورد تردد حذف شد.");
    await load();
    setBusy(false);
  }

  async function submitLeave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!leaveStart || !leaveEnd || leaveStart > leaveEnd || !leaveReason.trim()) {
      setError("بازهٔ تاریخ و دلیل مرخصی را کامل و بررسی کنید.");
      return;
    }
    const hourly = leaveType === "hourly_paid";
    if (hourly && (!leaveStartTime || !leaveEndTime || leaveStartTime >= leaveEndTime)) {
      setError("برای مرخصی ساعتی، ساعت شروع و پایان معتبر وارد کنید.");
      return;
    }
    const hours = hourly
      ? (Number(leaveEndTime.slice(0, 2)) * 60 +
          Number(leaveEndTime.slice(3, 5)) -
          Number(leaveStartTime.slice(0, 2)) * 60 -
          Number(leaveStartTime.slice(3, 5))) /
        60
      : null;
    setBusy(true);
    const { error: insertError } = await supabase.from("leave_requests").insert({
      user_id: auth.userId,
      leave_type: leaveType,
      start_date: leaveStart,
      end_date: leaveEnd,
      start_time: hourly ? leaveStartTime : null,
      end_time: hourly ? leaveEndTime : null,
      total_hours: hours,
      reason: leaveReason.trim(),
      substitute_user_id: substituteId || null,
    });
    if (insertError) {
      console.error("Unable to submit leave request.", insertError);
      setError("ثبت درخواست مرخصی انجام نشد؛ اطلاعات و دسترسی خود را بررسی کنید.");
      setBusy(false);
      return;
    }
    setLeaveReason("");
    setSubstituteId("");
    setMessage("درخواست مرخصی ثبت شد و برای بررسی ارسال گردید.");
    await load();
    setBusy(false);
  }

  async function cancelLeave(request: LeaveRequest) {
    if (!window.confirm("درخواست در انتظار بررسی لغو شود؟")) return;
    setBusy(true);
    setError("");
    const { error: cancelError } = await supabase
      .from("leave_requests")
      .update({ status: "canceled" })
      .eq("id", request.id)
      .eq("user_id", auth.userId)
      .eq("status", "pending");
    if (cancelError) {
      console.error("Unable to cancel leave request.", cancelError);
      setError("لغو درخواست انجام نشد؛ ممکن است وضعیت آن تغییر کرده باشد.");
    } else {
      setMessage("درخواست مرخصی لغو شد.");
      await load();
    }
    setBusy(false);
  }

  async function reviewLeave(request: LeaveRequest, status: "approved" | "rejected") {
    setBusy(true);
    setError("");
    setMessage("");
    const { error: reviewError } = await supabase
      .from("leave_requests")
      .update({ status, manager_note: reviewNotes[request.id]?.trim() || null })
      .eq("id", request.id)
      .eq("status", "pending");
    if (reviewError) {
      console.error("Unable to review leave request.", reviewError);
      setError("ثبت نتیجهٔ بررسی انجام نشد؛ درخواست را دوباره بارگیری کنید.");
    } else {
      setMessage(status === "approved" ? "درخواست مرخصی تأیید شد." : "درخواست مرخصی رد شد.");
      await load();
    }
    setBusy(false);
  }

  return {
    clockNote,
    setClockNote,
    leaveType,
    setLeaveType,
    leaveStart,
    setLeaveStart,
    leaveEnd,
    setLeaveEnd,
    leaveStartTime,
    setLeaveStartTime,
    leaveEndTime,
    setLeaveEndTime,
    leaveReason,
    setLeaveReason,
    substituteId,
    setSubstituteId,
    clock,
    setClock,
    reviewNotes,
    setReviewNotes,
    editingLogId,
    setEditingLogId,
    attendanceDraft,
    setAttendanceDraft,
    canEditAttendance,
    canDeleteAttendance,
    runClockAction,
    beginEditAttendance,
    saveAttendanceEdit,
    deleteAttendance,
    submitLeave,
    cancelLeave,
    reviewLeave,
  };
}
