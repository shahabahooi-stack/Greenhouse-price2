import { CalendarClock, Check, Clock3, FileClock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { todayIsoDate } from "@/lib/erp-operations";
import type { AttendanceLog } from "./shared";
import { fa, faDate, minutesLabel, statusLabels, timeLabel } from "./shared";

export function DailyTab({
  todayLog,
  ownLogs,
  clock,
  clockNote,
  setClockNote,
  busy,
  runClockAction,
}: {
  todayLog: AttendanceLog | undefined;
  ownLogs: AttendanceLog[];
  clock: Date;
  clockNote: string;
  setClockNote: (value: string) => void;
  busy: boolean;
  runClockAction: (action: "in" | "out") => void;
}) {
  return (
    <div className="grid gap-5 xl:grid-cols-[1.05fr_.95fr]">
      <section className="desk-panel">
        <div className="desk-panel-head">
          <span className="desk-panel-icon"><Clock3 className="size-4" /></span>
          ثبت کار امروز
          <span className="mr-auto text-xs font-normal text-muted-foreground">{faDate(todayIsoDate())}</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border bg-secondary/45 p-3">
            <p className="text-xs text-muted-foreground">ورود</p>
            <p className="mt-1 font-display text-lg font-extrabold">{timeLabel(todayLog?.clock_in)}</p>
          </div>
          <div className="rounded-2xl border bg-secondary/45 p-3">
            <p className="text-xs text-muted-foreground">خروج</p>
            <p className="mt-1 font-display text-lg font-extrabold">{timeLabel(todayLog?.clock_out)}</p>
          </div>
          <div className="rounded-2xl border bg-secondary/45 p-3">
            <p className="text-xs text-muted-foreground">مدت کار ثبت‌شده</p>
            <p className="mt-1 text-sm font-bold">
              {todayLog?.duration_minutes
                ? minutesLabel(todayLog.duration_minutes)
                : todayLog?.clock_in
                  ? minutesLabel(Math.max(0, Math.floor((clock.getTime() - new Date(todayLog.clock_in).getTime()) / 60000)))
                  : "هنوز ثبت نشده"}
            </p>
          </div>
        </div>
        <label className="mt-4 block space-y-1.5 text-sm font-semibold">
          یادداشت ورود
          <Textarea value={clockNote} onChange={(event) => setClockNote(event.target.value)} rows={2} maxLength={500} placeholder="شرح کوتاه کار یا محل فعالیت" disabled={Boolean(todayLog?.clock_in)} />
        </label>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="button" className="btn-gradient" disabled={busy || Boolean(todayLog?.clock_in)} onClick={() => runClockAction("in")}>
            <CalendarClock className="size-4" /> {busy ? "در حال ثبت…" : "ثبت ورود"}
          </Button>
          <Button type="button" variant="destructive" disabled={busy || !todayLog?.clock_in || Boolean(todayLog.clock_out)} onClick={() => runClockAction("out")}>
            <Check className="size-4" /> ثبت خروج
          </Button>
        </div>
        {todayLog?.note && <p className="mt-3 text-xs leading-6 text-muted-foreground">یادداشت ثبت‌شده: {todayLog.note}</p>}
      </section>
      <section className="desk-panel">
        <div className="desk-panel-head">
          <span className="desk-panel-icon"><FileClock className="size-4" /></span>
          سوابق اخیر من<span className="desk-count">{fa(ownLogs.length)}</span>
        </div>
        {ownLogs.length === 0 ? (
          <div className="rounded-2xl border border-dashed p-7 text-center text-sm text-muted-foreground">هنوز سابقهٔ حضور ثبت نشده است.</div>
        ) : (
          <div className="divide-y divide-border">
            {ownLogs.map((log) => (
              <article key={log.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0">
                <div>
                  <p className="text-sm font-bold">{faDate(log.work_date)}</p>
                  <p className="mt-1 text-xs text-muted-foreground">ورود {timeLabel(log.clock_in)} · خروج {timeLabel(log.clock_out)}</p>
                </div>
                <div className="text-left">
                  <p className="text-sm font-bold">{minutesLabel(log.duration_minutes)}</p>
                  <span className="text-[11px] text-muted-foreground">{statusLabels[log.status] ?? "ثبت‌شده"}</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
