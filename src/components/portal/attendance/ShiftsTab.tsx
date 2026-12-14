import { Save, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { FormEvent } from "react";
import type { AttendanceSettings, Profile } from "./shared";
import { Field } from "./ui";

export function ShiftsTab({
  profiles,
  selectedStaff,
  setSelectedStaff,
  draftSettings,
  setDraftSettings,
  busy,
  saveSettings,
}: {
  profiles: Profile[];
  selectedStaff: string;
  setSelectedStaff: (value: string) => void;
  draftSettings: Partial<AttendanceSettings>;
  setDraftSettings: (value: (current: Partial<AttendanceSettings>) => Partial<AttendanceSettings>) => void;
  busy: boolean;
  saveSettings: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <section className="desk-panel">
      <div className="desk-panel-head"><span className="desk-panel-icon"><UserRound className="size-4" /></span>شخصی‌سازی شیفت پرسنل</div>
      {profiles.length === 0 ? (
        <div className="rounded-2xl border border-dashed p-7 text-center text-sm text-muted-foreground">پرسنل فعال برای تنظیم شیفت یافت نشد.</div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(190px,.65fr)_1.35fr]">
          <Field label="انتخاب پرسنل">
            <select className="h-10 w-full border border-input px-3 text-sm" value={selectedStaff} onChange={(event) => setSelectedStaff(event.target.value)}>
              {profiles.map((person) => <option key={person.user_id} value={person.user_id}>{person.display_name} · {person.position || "بدون عنوان"}</option>)}
            </select>
          </Field>
          <form onSubmit={saveSettings} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="شروع کار"><Input type="time" required dir="ltr" value={String(draftSettings.work_start_time ?? "08:00").slice(0, 5)} onChange={(event) => setDraftSettings((current) => ({ ...current, work_start_time: event.target.value }))} /></Field>
              <Field label="پایان کار"><Input type="time" required dir="ltr" value={String(draftSettings.work_end_time ?? "16:30").slice(0, 5)} onChange={(event) => setDraftSettings((current) => ({ ...current, work_end_time: event.target.value }))} /></Field>
              <Field label="پایان کار پنجشنبه"><Input type="time" dir="ltr" value={String(draftSettings.thursday_end_time ?? "13:00").slice(0, 5)} onChange={(event) => setDraftSettings((current) => ({ ...current, thursday_end_time: event.target.value || null }))} /></Field>
              <Field label="سهمیهٔ ماهانه (روز)"><Input type="number" min="0" step="0.5" value={Number(draftSettings.monthly_leave_quota_days ?? 2.5)} onChange={(event) => setDraftSettings((current) => ({ ...current, monthly_leave_quota_days: Number(event.target.value) }))} /></Field>
              <Field label="مهلت شناوری (دقیقه)"><Input type="number" min="0" step="1" value={Number(draftSettings.flexible_grace_minutes ?? 15)} onChange={(event) => setDraftSettings((current) => ({ ...current, flexible_grace_minutes: Number(event.target.value) }))} /></Field>
              <label className="flex items-center gap-2 self-end rounded-xl border px-3 py-2.5 text-sm font-semibold">
                <input type="checkbox" checked={draftSettings.is_active ?? true} onChange={(event) => setDraftSettings((current) => ({ ...current, is_active: event.target.checked }))} />
                شیفت فعال
              </label>
            </div>
            <Field label="یادداشت تنظیمات"><Textarea rows={2} value={String(draftSettings.notes ?? "")} onChange={(event) => setDraftSettings((current) => ({ ...current, notes: event.target.value }))} /></Field>
            <Button type="submit" disabled={busy}><Save className="size-4" /> ذخیرهٔ تنظیمات</Button>
          </form>
        </div>
      )}
    </section>
  );
}
