import type { Tables } from "@/integrations/store/database-types";
import { formatPersianDate, parsePersianDate } from "@/lib/erp-operations";

export type AttendanceLog = Tables<"attendance_logs">;
export type AttendanceSettings = Tables<"employee_attendance_settings">;
export type LeaveRequest = Tables<"leave_requests">;
export type Profile = Pick<
  Tables<"profiles">,
  "user_id" | "display_name" | "email" | "position" | "status"
>;
export type AttendanceDraft = {
  work_date: string;
  clock_in: string;
  clock_out: string;
  note: string;
  status: string;
};
export type ReportLog = AttendanceLog & { is_synthetic_leave?: boolean };

export const fa = (value: number, digits = 0) =>
  new Intl.NumberFormat("fa-IR", { maximumFractionDigits: digits }).format(value);
export const persianDigits = (value: string) =>
  value.replace(/\d/g, (digit) => "۰۱۲۳۴۵۶۷۸۹"[Number(digit)] ?? digit);
export const faDate = (value: string) => persianDigits(formatPersianDate(value));
export const timeText = (value: string | null | undefined) =>
  value ? persianDigits(value.slice(0, 5)) : "";
export function tehranIsoDate(value: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(value));
  const part = (name: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === name)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}
export const timeLabel = (value: string | null | undefined) =>
  value
    ? new Intl.DateTimeFormat("fa-IR", {
        timeZone: "Asia/Tehran",
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(value))
    : "—";
export const timeInputValue = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Tehran",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).format(new Date(value))
    : "";
export const tehranDateTime = (date: string, time: string) =>
  date && time ? new Date(`${date}T${time}:00+03:30`).toISOString() : null;

export const statusLabels: Record<string, string> = {
  pending: "در انتظار بررسی",
  approved: "تأیید شده",
  rejected: "رد شده",
  cancelled: "لغو شده",
  canceled: "لغو شده",
  present: "حاضر",
  late: "با تأخیر",
  incomplete: "ناقص",
  absent: "غایب",
  leave: "مرخصی",
  on_leave: "مرخصی",
  remote: "دورکار",
  working: "در حال کار",
};
export const leaveTypes = [
  { value: "daily_paid", label: "مرخصی استحقاقی روزانه" },
  { value: "hourly_paid", label: "مرخصی استحقاقی ساعتی" },
  { value: "medical", label: "مرخصی استعلاجی" },
  { value: "unpaid", label: "مرخصی بدون حقوق" },
  { value: "special", label: "مرخصی ویژه" },
];
export const monthNames = [
  "فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور",
  "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند",
];

export function currentYearMonth() {
  const parts = new Intl.DateTimeFormat("en-US-u-ca-persian", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "numeric",
  }).formatToParts(new Date());
  return {
    year: Number(parts.find((part) => part.type === "year")?.value),
    month: Number(parts.find((part) => part.type === "month")?.value),
  };
}

export function jalaliRange(year: number, month: number) {
  const start = parsePersianDate(`${year}/${month}/01`);
  const followingStart = month === 12
    ? parsePersianDate(`${year + 1}/01/01`)
    : parsePersianDate(`${year}/${month + 1}/01`);
  if (!start || !followingStart) return { start: "", end: "" };
  const lastDay = new Date(`${followingStart}T00:00:00Z`);
  lastDay.setUTCDate(lastDay.getUTCDate() - 1);
  return { start, end: lastDay.toISOString().slice(0, 10) };
}

export function calendarDatesInclusive(start: string, end: string) {
  const days: string[] = [];
  const cursor = new Date(`${start}T00:00:00Z`);
  const last = new Date(`${end}T00:00:00Z`);
  while (cursor <= last) {
    days.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return days;
}

export function uniqueLeaveDayCount(
  requests: LeaveRequest[],
  range: { start: string; end: string },
  accepts: (request: LeaveRequest) => boolean,
) {
  const days = new Set<string>();
  for (const request of requests) {
    if (
      !accepts(request) ||
      request.end_date < range.start ||
      request.start_date > range.end
    ) continue;
    const start = request.start_date < range.start ? range.start : request.start_date;
    const end = request.end_date > range.end ? range.end : request.end_date;
    for (const date of calendarDatesInclusive(start, end)) {
      days.add(`${request.user_id}:${date}`);
    }
  }
  return days.size;
}

export async function readAllPages<Row>(
  fetchPage: (
    from: number,
    to: number,
  ) => Promise<{ data: Row[] | null; error: { message: string } | null }>,
) {
  const pageSize = 1000;
  const rows: Row[] = [];
  for (let offset = 0; ; offset += pageSize) {
    const result = await fetchPage(offset, offset + pageSize - 1);
    if (result.error) throw result.error;
    const page = result.data ?? [];
    rows.push(...page);
    if (page.length < pageSize) return rows;
  }
}

export function minutesLabel(minutes: number) {
  const value = Math.max(0, minutes);
  const hours = Math.floor(value / 60);
  const rest = value % 60;
  return `${fa(hours)} ساعت${rest ? ` و ${fa(rest)} دقیقه` : ""}`;
}

export function localDefaultSettings(): Partial<AttendanceSettings> {
  return {
    work_start_time: "08:00",
    work_end_time: "16:30",
    thursday_end_time: "13:00",
    monthly_leave_quota_days: 2.5,
    flexible_grace_minutes: 15,
    is_active: true,
    notes: "",
  };
}
