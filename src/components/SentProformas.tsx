import { useMemo } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { formatPersianDate, parsePersianDate } from "@/lib/erp-operations";
import type { SentProforma, SentProformaUpdate } from "@/lib/sent-proformas";

const fa = (value: number, maximumFractionDigits = 0) =>
  new Intl.NumberFormat("fa-IR", { maximumFractionDigits }).format(value);

const formatSentAt = (value: string) =>
  new Intl.DateTimeFormat("fa-IR-u-ca-persian", { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(value),
  );
const formatDocumentDate = (value: string) => {
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : parsePersianDate(value);
  return iso ? formatPersianDate(iso) : value || "—";
};

export function SentProformas({
  records,
  error,
  onUpdate,
}: {
  records: SentProforma[];
  error: string;
  onUpdate: (id: string, update: Partial<SentProformaUpdate>) => void;
}) {
  const sortedRecords = useMemo(
    () => [...records].sort((a, b) => b.sentAt.localeCompare(a.sentAt)),
    [records],
  );

  return (
    <main className="mx-auto max-w-6xl space-y-5 px-4 py-6">
      <div>
        <h2 className="font-display text-xl font-bold">پیش‌فاکتورهای ارسال‌شده</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          این فهرست و وضعیت پیگیری برای حساب کاربری شما روی سرور ذخیره می‌شود.
        </p>
      </div>
      {error && (
        <p
          role="alert"
          className="border-r-4 border-destructive bg-card p-4 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      {sortedRecords.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-8 text-center text-muted-foreground">
          هنوز پیش‌فاکتوری ثبت نشده است. پس از ارسال واقعی، از تب «صدور پیش‌فاکتور» آن را به این
          فهرست اضافه کنید.
        </p>
      ) : (
        <div className="space-y-4">
          {sortedRecords.map((record) => (
            <article
              key={record.id}
              className="space-y-4 rounded-xl border border-border bg-card p-4 shadow-soft sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
                <div>
                  <h3 className="font-display text-lg font-bold">{record.customer}</h3>
                  <p className="text-sm text-muted-foreground">
                    شمارهٔ پیش‌فاکتور: <span dir="ltr">{record.number}</span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    ارسال‌شده در {formatSentAt(record.sentAt)}
                    {" · "}
                    تاریخ سند {formatDocumentDate(record.date)}
                  </p>
                </div>
                <div className="text-sm sm:text-left">
                  <p>{fa(record.totalRial)} ریال</p>
                  <p className="text-muted-foreground">{fa(record.squareMetres, 1)} متر مربع</p>
                  <p className="text-xs text-muted-foreground">
                    {fa(record.dimensions.spans)} دهانه · {fa(record.dimensions.width, 1)} ×{" "}
                    {fa(record.dimensions.length, 1)} متر
                  </p>
                </div>
              </div>

              <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
                <div className="space-y-3">
                  <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
                    <Checkbox
                      checked={record.followUpRequired}
                      onCheckedChange={(checked) =>
                        onUpdate(record.id, { followUpRequired: checked === true })
                      }
                    />
                    نیازمند پیگیری
                  </label>
                  <fieldset className="space-y-2">
                    <legend className="text-sm font-semibold">وضعیت اقدام</legend>
                    <label className="flex cursor-pointer items-center gap-2 text-sm">
                      <Checkbox
                        checked={record.actionStatus === "in_progress"}
                        onCheckedChange={(checked) =>
                          onUpdate(record.id, {
                            actionStatus: checked === true ? "in_progress" : "pending",
                          })
                        }
                      />
                      در دست اقدام
                    </label>
                    <label className="flex cursor-pointer items-center gap-2 text-sm">
                      <Checkbox
                        checked={record.actionStatus === "done"}
                        onCheckedChange={(checked) =>
                          onUpdate(record.id, {
                            actionStatus: checked === true ? "done" : "pending",
                          })
                        }
                      />
                      اقدام شده
                    </label>
                  </fieldset>
                </div>
                <label className="block space-y-2 text-sm">
                  <span className="font-semibold">نتیجهٔ پیگیری</span>
                  <textarea
                    rows={3}
                    className="w-full rounded-md border border-input bg-background p-3"
                    value={record.followUpResult}
                    placeholder="نتیجه یا توضیحات پیگیری را بنویسید…"
                    onChange={(event) =>
                      onUpdate(record.id, { followUpResult: event.target.value })
                    }
                  />
                </label>
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
