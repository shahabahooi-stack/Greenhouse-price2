import { Check, ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { LeaveRequest } from "./shared";
import { fa, faDate, leaveTypes, statusLabels, tehranIsoDate, timeText } from "./shared";

export function ReviewTab({
  pendingLeaves,
  busy,
  reviewNotes,
  setReviewNotes,
  reviewLeave,
  staffName,
}: {
  pendingLeaves: LeaveRequest[];
  busy: boolean;
  reviewNotes: Record<string, string>;
  setReviewNotes: (value: (current: Record<string, string>) => Record<string, string>) => void;
  reviewLeave: (request: LeaveRequest, status: "approved" | "rejected") => void;
  staffName: (userId: string) => string;
}) {
  return (
    <section className="desk-panel">
      <div className="desk-panel-head"><span className="desk-panel-icon"><ShieldCheck className="size-4" /></span>کارتابل بررسی مدیر<span className="desk-count">{fa(pendingLeaves.length)}</span></div>
      {pendingLeaves.length === 0 ? (
        <div className="rounded-2xl border border-dashed p-7 text-center text-sm text-muted-foreground">درخواست در انتظار بررسی وجود ندارد.</div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {pendingLeaves.map((request) => (
            <article key={request.id} className="rounded-2xl border bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-bold">{staffName(request.user_id)}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {leaveTypes.find((type) => type.value === request.leave_type)?.label ?? "مرخصی"}
                    {" · "}{faDate(request.start_date)}
                    {request.end_date !== request.start_date ? ` تا ${faDate(request.end_date)}` : ""}
                    {request.total_hours ? ` · ${fa(request.total_hours, 1)} ساعت (${timeText(request.start_time)} تا ${timeText(request.end_time)})` : ""}
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground">تاریخ درخواست: {faDate(tehranIsoDate(request.created_at))}</p>
                </div>
                <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-900">{statusLabels["pending"]}</span>
              </div>
              <p className="mt-3 text-sm leading-6">{request.reason}</p>
              {request.substitute_user_id && <p className="mt-1 text-xs text-muted-foreground">جایگزین: {staffName(request.substitute_user_id)}</p>}
              <Textarea className="mt-3" rows={2} value={reviewNotes[request.id] ?? ""} onChange={(event) => setReviewNotes((current) => ({ ...current, [request.id]: event.target.value }))} placeholder="یادداشت مدیر (اختیاری)" />
              <div className="mt-3 flex gap-2">
                <Button type="button" size="sm" disabled={busy} onClick={() => reviewLeave(request, "approved")}><Check className="size-4" /> تأیید</Button>
                <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => reviewLeave(request, "rejected")}><X className="size-4" /> رد درخواست</Button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
