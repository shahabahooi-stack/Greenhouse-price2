import { CalendarDays, FileClock, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FaDateInput } from "@/components/ui/fa-date-input";
import type { FormEvent } from "react";
import type { LeaveRequest, Profile } from "./shared";
import { fa, faDate, leaveTypes, statusLabels, timeText } from "./shared";
import { Field } from "./ui";

export function LeaveTab({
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
  profiles,
  userId,
  ownLeaves,
  quota,
  monthUsedDays,
  yearUsedDays,
  monthHourlyUsed,
  yearHourlyUsed,
  currentYear,
  busy,
  submitLeave,
  cancelLeave,
}: {
  leaveType: string;
  setLeaveType: (value: string) => void;
  leaveStart: string;
  setLeaveStart: (value: string) => void;
  leaveEnd: string;
  setLeaveEnd: (value: string) => void;
  leaveStartTime: string;
  setLeaveStartTime: (value: string) => void;
  leaveEndTime: string;
  setLeaveEndTime: (value: string) => void;
  leaveReason: string;
  setLeaveReason: (value: string) => void;
  substituteId: string;
  setSubstituteId: (value: string) => void;
  profiles: Profile[];
  userId: string;
  ownLeaves: LeaveRequest[];
  quota: number;
  monthUsedDays: number;
  yearUsedDays: number;
  monthHourlyUsed: number;
  yearHourlyUsed: number;
  currentYear: number;
  busy: boolean;
  submitLeave: (event: FormEvent<HTMLFormElement>) => void;
  cancelLeave: (request: LeaveRequest) => void;
}) {
  return (
    <div className="grid gap-5 xl:grid-cols-[1.05fr_.95fr]">
      <section className="desk-panel">
        <div className="desk-panel-head"><span className="desk-panel-icon"><CalendarDays className="size-4" /></span>درخواست مرخصی</div>
        <form onSubmit={submitLeave} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="نوع مرخصی">
              <select className="h-10 w-full border border-input px-3 text-sm" value={leaveType} onChange={(event) => setLeaveType(event.target.value)}>
                {leaveTypes.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </Field>
            <Field label="همکار جایگزین (اختیاری)">
              <select className="h-10 w-full border border-input px-3 text-sm" value={substituteId} onChange={(event) => setSubstituteId(event.target.value)}>
                <option value="">بدون جایگزین</option>
                {profiles.filter((person) => person.user_id !== userId).map((person) => <option key={person.user_id} value={person.user_id}>{person.display_name}</option>)}
              </select>
            </Field>
            <Field label="از تاریخ"><FaDateInput value={leaveStart} onChange={setLeaveStart} ariaLabel="تاریخ شروع مرخصی" /></Field>
            <Field label="تا تاریخ"><FaDateInput value={leaveEnd} onChange={setLeaveEnd} ariaLabel="تاریخ پایان مرخصی" /></Field>
          </div>
          {leaveType === "hourly_paid" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="ساعت شروع"><Input type="time" required value={leaveStartTime} onChange={(event) => setLeaveStartTime(event.target.value)} dir="ltr" /></Field>
              <Field label="ساعت پایان"><Input type="time" required value={leaveEndTime} onChange={(event) => setLeaveEndTime(event.target.value)} dir="ltr" /></Field>
            </div>
          )}
          <Field label="دلیل درخواست"><Textarea required rows={3} maxLength={1200} value={leaveReason} onChange={(event) => setLeaveReason(event.target.value)} placeholder="توضیح کوتاه برای بررسی درخواست" /></Field>
          <div className="rounded-xl bg-secondary/60 p-3">
            <p className="mb-2 text-xs font-bold">خلاصهٔ سهمیه و استفادهٔ مرخصی استحقاقی</p>
            <div className="grid gap-2 text-xs sm:grid-cols-2">
              <span>سهمیهٔ ماهانه: <strong>{fa(quota, 1)} روز</strong></span>
              <span>مصرف این ماه: <strong>{fa(monthUsedDays, 1)} روز</strong></span>
              <span>ماندهٔ سهمیهٔ ماهانه: <strong>{fa(Math.max(0, quota - monthUsedDays), 1)} روز</strong></span>
              <span>مصرف سال جاری ({fa(currentYear)}): <strong>{fa(yearUsedDays, 1)} روز</strong></span>
              <span>مرخصی ساعتی این ماه: <strong>{fa(monthHourlyUsed, 1)} ساعت</strong></span>
              <span>مرخصی ساعتی سال: <strong>{fa(yearHourlyUsed, 1)} ساعت</strong></span>
            </div>
          </div>
          <Button type="submit" className="btn-gradient w-full sm:w-auto" disabled={busy}><CalendarDays className="size-4" />{busy ? "در حال ارسال…" : "ثبت درخواست"}</Button>
        </form>
      </section>
      <section className="desk-panel">
        <div className="desk-panel-head"><span className="desk-panel-icon"><FileClock className="size-4" /></span>درخواست‌های من</div>
        {ownLeaves.length === 0 ? (
          <div className="rounded-2xl border border-dashed p-7 text-center text-sm text-muted-foreground">درخواستی برای نمایش وجود ندارد.</div>
        ) : (
          <div className="space-y-2.5">
            {ownLeaves.map((request) => (
              <article key={request.id} className="rounded-2xl border p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold">{leaveTypes.find((type) => type.value === request.leave_type)?.label ?? "مرخصی"}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {faDate(request.start_date)}{request.end_date !== request.start_date ? ` تا ${faDate(request.end_date)}` : ""}
                      {request.total_hours ? ` · ${fa(request.total_hours, 1)} ساعت (${timeText(request.start_time)} تا ${timeText(request.end_time)})` : ""}
                    </p>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${request.status === "approved" ? "bg-primary/10 text-primary" : request.status === "rejected" ? "bg-destructive/10 text-destructive" : "bg-secondary text-muted-foreground"}`}>{statusLabels[request.status] ?? "ثبت‌شده"}</span>
                </div>
                <p className="mt-2 text-xs leading-6 text-muted-foreground">{request.reason}</p>
                {request.manager_note && <p className="mt-1 border-r-2 border-primary/30 pr-2 text-xs leading-6">یادداشت مدیر: {request.manager_note}</p>}
                {request.status === "pending" && <Button type="button" variant="ghost" size="sm" className="mt-1 h-8 text-destructive" disabled={busy} onClick={() => cancelLeave(request)}><X className="size-3.5" /> لغو درخواست</Button>}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
