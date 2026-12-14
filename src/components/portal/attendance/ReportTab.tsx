import { Fragment, type Dispatch, type SetStateAction } from "react";
import { Pencil, Printer, Save, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FaDateInput } from "@/components/ui/fa-date-input";
import type { AttendanceDraft, AttendanceLog, Profile, ReportLog } from "./shared";
import { fa, faDate, minutesLabel, monthNames, statusLabels, timeLabel } from "./shared";
import { Field } from "./ui";

export function ReportTab({
  canViewAllRecords,
  reportMonth,
  setReportMonth,
  reportYear,
  setReportYear,
  years,
  reportPerson,
  setReportPerson,
  profiles,
  reportRange,
  reportDailyRows,
  reportTotals,
  reportLeaveDays,
  reportLeaveHours,
  canEditAttendance,
  canDeleteAttendance,
  busy,
  staffName,
  editingLogId,
  attendanceDraft,
  setAttendanceDraft,
  beginEditAttendance,
  saveAttendanceEdit,
  deleteAttendance,
  cancelEdit,
}: {
  canViewAllRecords: boolean;
  reportMonth: number;
  setReportMonth: (month: number) => void;
  reportYear: number;
  setReportYear: (year: number) => void;
  years: number[];
  reportPerson: string;
  setReportPerson: (value: string) => void;
  profiles: Profile[];
  reportRange: { start: string; end: string };
  reportDailyRows: ReportLog[];
  reportTotals: { minutes: number; delay: number; early: number; overtime: number };
  reportLeaveDays: number;
  reportLeaveHours: number;
  canEditAttendance: boolean;
  canDeleteAttendance: boolean;
  busy: boolean;
  staffName: (userId: string) => string;
  editingLogId: string | null;
  attendanceDraft: AttendanceDraft | null;
  setAttendanceDraft: Dispatch<SetStateAction<AttendanceDraft | null>>;
  beginEditAttendance: (log: AttendanceLog) => void;
  saveAttendanceEdit: (log: AttendanceLog) => void;
  deleteAttendance: (log: AttendanceLog) => void;
  cancelEdit: () => void;
}) {
  return (
    <section className="desk-panel">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="desk-panel-head mb-0">گزارش جامع تردد و کارکرد</div>
        <Button type="button" variant="outline" size="sm" className="print:hidden" onClick={() => window.print()}><Printer className="size-4" /> چاپ گزارش</Button>
      </div>
      <div className="my-4 grid gap-3 sm:grid-cols-3 print:hidden">
        <Field label="ماه شمسی">
          <select className="h-10 w-full border border-input px-3 text-sm" value={reportMonth} onChange={(event) => setReportMonth(Number(event.target.value))}>
            {monthNames.map((name, index) => <option key={name} value={index + 1}>{name}</option>)}
          </select>
        </Field>
        <Field label="سال شمسی">
          <select className="h-10 w-full border border-input px-3 text-sm" value={reportYear} onChange={(event) => setReportYear(Number(event.target.value))}>
            {years.map((year) => <option key={year} value={year}>{fa(year)}</option>)}
          </select>
        </Field>
        {canViewAllRecords && (
          <Field label="پرسنل">
            <select className="h-10 w-full border border-input px-3 text-sm" value={reportPerson} onChange={(event) => setReportPerson(event.target.value)}>
              <option value="all">همهٔ پرسنل</option>
              {profiles.map((person) => <option key={person.user_id} value={person.user_id}>{person.display_name}</option>)}
            </select>
          </Field>
        )}
      </div>
      <p className="mb-3 text-xs text-muted-foreground">دورهٔ گزارش: {faDate(reportRange.start)} تا {faDate(reportRange.end)}</p>
      {reportDailyRows.length === 0 ? (
        <div className="rounded-2xl border border-dashed p-7 text-center text-sm text-muted-foreground">برای این ماه سابقه‌ای در دسترس نیست.</div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border">
          <table className="w-full min-w-[1080px] text-right text-xs">
            <thead className="bg-secondary/70">
              <tr>
                <th className="px-3 py-3 font-bold">تاریخ</th>
                {canViewAllRecords && <th className="px-3 py-3 font-bold">پرسنل</th>}
                <th className="px-3 py-3 font-bold">ورود</th>
                <th className="px-3 py-3 font-bold">خروج</th>
                <th className="px-3 py-3 font-bold">مدت کار</th>
                <th className="px-3 py-3 font-bold">تأخیر</th>
                <th className="px-3 py-3 font-bold">خروج زودهنگام</th>
                <th className="px-3 py-3 font-bold">اضافه‌کار</th>
                <th className="px-3 py-3 font-bold">وضعیت</th>
                {(canEditAttendance || canDeleteAttendance) && <th className="px-3 py-3 font-bold print:hidden">مدیریت رکورد</th>}
              </tr>
            </thead>
            <tbody className="divide-y">
              {reportDailyRows.map((log) => (
                <Fragment key={log.id}>
                  <tr>
                    <td className="whitespace-nowrap px-3 py-3 font-semibold">{faDate(log.work_date)}</td>
                    {canViewAllRecords && <td className="px-3 py-3">{staffName(log.user_id)}</td>}
                    <td className="px-3 py-3">{timeLabel(log.clock_in)}</td>
                    <td className="px-3 py-3">{timeLabel(log.clock_out)}</td>
                    <td className="px-3 py-3">{minutesLabel(log.duration_minutes)}</td>
                    <td className="px-3 py-3">{minutesLabel(log.delay_minutes)}</td>
                    <td className="px-3 py-3">{minutesLabel(log.early_leave_minutes)}</td>
                    <td className="px-3 py-3">{minutesLabel(log.overtime_minutes)}</td>
                    <td className="px-3 py-3">{statusLabels[log.status] ?? "ثبت‌شده"}</td>
                    {(canEditAttendance || canDeleteAttendance) && (
                      <td className="whitespace-nowrap px-3 py-2 print:hidden">
                        {!log.is_synthetic_leave && (
                          <div className="flex gap-1">
                            {canEditAttendance && (
                              <Button type="button" variant="ghost" size="icon" aria-label="ویرایش رکورد تردد" title="ویرایش" disabled={busy} onClick={() => beginEditAttendance(log)}>
                                <Pencil className="size-4" />
                              </Button>
                            )}
                            {canDeleteAttendance && (
                              <Button type="button" variant="ghost" size="icon" aria-label="حذف رکورد تردد" title="حذف" disabled={busy} onClick={() => deleteAttendance(log)}>
                                <Trash2 className="size-4 text-destructive" />
                              </Button>
                            )}
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                  {editingLogId === log.id && attendanceDraft && !log.is_synthetic_leave && (
                    <tr className="bg-secondary/30">
                      <td colSpan={8 + (canViewAllRecords ? 1 : 0) + (canEditAttendance || canDeleteAttendance ? 1 : 0)} className="p-3">
                        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                          <Field label="تاریخ تردد">
                            <FaDateInput value={attendanceDraft.work_date} onChange={(work_date) => setAttendanceDraft((current) => current ? { ...current, work_date } : current)} ariaLabel="تغییر تاریخ تردد" />
                          </Field>
                          <Field label="ساعت ورود"><Input type="time" dir="ltr" value={attendanceDraft.clock_in} onChange={(event) => setAttendanceDraft((current) => current ? { ...current, clock_in: event.target.value } : current)} /></Field>
                          <Field label="ساعت خروج"><Input type="time" dir="ltr" value={attendanceDraft.clock_out} onChange={(event) => setAttendanceDraft((current) => current ? { ...current, clock_out: event.target.value } : current)} /></Field>
                          <Field label="وضعیت">
                            <select className="h-10 w-full border border-input px-3 text-sm" value={attendanceDraft.status} onChange={(event) => setAttendanceDraft((current) => current ? { ...current, status: event.target.value } : current)}>
                              <option value="present">حاضر</option>
                              <option value="late">با تأخیر</option>
                              <option value="incomplete">ناقص</option>
                              <option value="leave">مرخصی</option>
                              <option value="absent">غایب</option>
                              <option value="remote">دورکار</option>
                            </select>
                          </Field>
                          <Field label="یادداشت"><Textarea rows={2} value={attendanceDraft.note} onChange={(event) => setAttendanceDraft((current) => current ? { ...current, note: event.target.value } : current)} /></Field>
                          <div className="flex items-end gap-2">
                            <Button type="button" size="sm" disabled={busy} onClick={() => saveAttendanceEdit(log)}><Save className="size-4" /> ذخیره</Button>
                            <Button type="button" variant="outline" size="sm" disabled={busy} onClick={cancelEdit}><X className="size-4" /> انصراف</Button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
            <tfoot className="border-t-2 bg-secondary/40 font-bold">
              <tr>
                <td colSpan={canViewAllRecords ? 4 : 3} className="px-3 py-3">جمع کل دوره</td>
                <td className="px-3 py-3">{minutesLabel(reportTotals.minutes)}</td>
                <td className="px-3 py-3">{minutesLabel(reportTotals.delay)}</td>
                <td className="px-3 py-3">{minutesLabel(reportTotals.early)}</td>
                <td className="px-3 py-3">{minutesLabel(reportTotals.overtime)}</td>
                <td />
                {(canEditAttendance || canDeleteAttendance) && <td className="print:hidden" />}
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      <div className="mt-4 grid gap-2 rounded-2xl border bg-secondary/35 p-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
        <p>مجموع کارکرد: <strong>{minutesLabel(reportTotals.minutes)}</strong></p>
        <p>مجموع تأخیر: <strong>{minutesLabel(reportTotals.delay)}</strong></p>
        <p>مجموع خروج زودهنگام: <strong>{minutesLabel(reportTotals.early)}</strong></p>
        <p>مجموع اضافه‌کار: <strong>{minutesLabel(reportTotals.overtime)}</strong></p>
        <p>مجموع روزهای مرخصی تأییدشده: <strong>{fa(reportLeaveDays, 1)} روز</strong></p>
        <p>مجموع ساعت مرخصی تأییدشده: <strong>{fa(reportLeaveHours, 1)} ساعت</strong></p>
      </div>
      <p className="mt-3 text-[11px] leading-5 text-muted-foreground print:hidden">گزارش بر پایهٔ رکوردهای حضور و مرخصی تأییدشده تهیه شده است؛ مبلغ حقوق در داده‌های این بخش تعریف نشده است.</p>
    </section>
  );
}
