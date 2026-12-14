import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Paperclip } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/store/client";
import {
  uploadViaServer,
  deleteFilesViaServer,
  fileUrlViaServer,
  fileExt,
  isAllowedUpload,
} from "@/lib/storage-proxy";
import type { AppRole } from "@/integrations/supabase/roles";
import {
  formatPersianDate,
  formatThousandsInput,
  parseAmountInput,
  parsePersianDate,
  todayPersianDate,
} from "@/lib/erp-operations";
import { MoneyInput } from "@/components/portal/MoneyInput";

export type CompanyExpense = {
  id: string;
  expense_date: string;
  category: string;
  title: string;
  payee: string;
  amount_rial: number | string;
  method: string;
  reference_no: string | null;
  due_date: string | null;
  note: string | null;
  attachment_paths: string[];
};

const expenseCategories = {
  office_rent: "اجارهٔ دفتر، انبار و محل کار",
  payroll: "حقوق، دستمزد و مزایا",
  government: "پرداخت به ارگان‌ها و سازمان‌ها",
  tax_insurance: "مالیات و بیمه",
  utilities: "آب، برق، گاز و اینترنت",
  telecom: "تلفن و ارتباطات",
  office_supplies: "لوازم و ملزومات اداری",
  fuel_transport: "سوخت، حمل و نقل و خودرو",
  repair_maintenance: "تعمیر و نگهداری",
  bank_fees: "کارمزد بانکی و خدمات مالی",
  marketing: "تبلیغات و بازاریابی",
  hospitality: "پذیرایی و مهمانی",
  other: "سایر هزینه‌ها",
} as const;

const expenseMethods = { cash: "نقد", card: "کارت", transfer: "حواله", cheque: "چک" } as const;

type CategoryKey = keyof typeof expenseCategories;

const fa = (n: number) => new Intl.NumberFormat("fa-IR").format(Math.round(n));
const sel = "h-10 rounded-md border border-input bg-background px-2 text-sm";

function emptyForm() {
  return {
    date: todayPersianDate(),
    category: "office_rent" as CategoryKey,
    title: "",
    payee: "",
    amount: "",
    method: "transfer" as keyof typeof expenseMethods,
    ref: "",
    due: "",
    note: "",
  };
}

export function CompanyExpensesModule({ role }: { role: AppRole }) {
  const isAdmin = role === "admin" || role === "accountant";
  const [editingId, setEditingId] = useState<string | null>(null);
  const [keepPaths, setKeepPaths] = useState<string[]>([]);
  const [expenses, setExpenses] = useState<CompanyExpense[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [categoryFilter, setCategoryFilter] = useState<"all" | CategoryKey>("all");
  const [search, setSearch] = useState("");
  const [preview, setPreview] = useState<{ url: string; pdf: boolean } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error: loadError } = await supabase
      .from("company_expenses")
      .select("*")
      .order("expense_date", { ascending: false });
    if (loadError) {
      console.error("Unable to load company expenses.", loadError);
      setError("هزینه‌های شرکت بارگیری نشدند؛ دسترسی مالی را بررسی کنید.");
      setExpenses([]);
    } else {
      setExpenses((data ?? []) as unknown as CompanyExpense[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const shown = useMemo(() => {
    const term = search.trim();
    return expenses.filter((expense) => {
      if (categoryFilter !== "all" && expense.category !== categoryFilter) return false;
      if (!term) return true;
      return [expense.title, expense.payee, expense.reference_no, expense.note]
        .filter(Boolean)
        .some((value) => String(value).includes(term));
    });
  }, [expenses, categoryFilter, search]);

  // چک‌های شرکت با سررسید گذشته یا نزدیک، تا از پرداخت دیرکرد جلوگیری شود.
  const dueCheques = useMemo(() => {
    return expenses
      .filter((row) => row.method === "cheque" && row.due_date)
      .map((row) => ({
        row,
        days: Math.ceil((new Date(`${row.due_date}T00:00:00Z`).getTime() - Date.now()) / 864e5),
      }))
      .filter((item) => Number.isFinite(item.days) && item.days <= 7)
      .sort((a, b) => a.days - b.days);
  }, [expenses]);

  const totals = useMemo(() => {
    const sum = (rows: CompanyExpense[]) =>
      rows.reduce((total, row) => total + Number(row.amount_rial || 0), 0);
    const thisMonth = todayPersianDate().slice(0, 7);
    const byCategory = new Map<string, number>();
    for (const row of shown) {
      byCategory.set(
        row.category,
        (byCategory.get(row.category) ?? 0) + Number(row.amount_rial || 0),
      );
    }
    const top = [...byCategory.entries()].sort((a, b) => b[1] - a[1])[0];
    return {
      total: sum(shown),
      count: shown.length,
      month: sum(
        shown.filter((row) => formatPersianDate(row.expense_date).slice(0, 7) === thisMonth),
      ),
      topCategory: top
        ? `${expenseCategories[top[0] as CategoryKey] ?? top[0]} · ${fa(top[1])}`
        : "—",
    };
  }, [shown]);

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setMsg("");
    const date = parsePersianDate(form.date);
    const amount = parseAmountInput(form.amount);
    const due = form.due.trim() ? parsePersianDate(form.due) : null;
    if (!form.title.trim() || !form.payee.trim()) {
      setError("شرح هزینه و طرف حساب (ارگان، شخص یا شرکت) را وارد کنید.");
      return;
    }
    if (!date) {
      setError("تاریخ شمسی معتبر نیست؛ قالب درست مانند ۱۴۰۵/۰۹/۱۶ است.");
      return;
    }
    if (!amount) {
      setError("مبلغ هزینه را به ریال وارد کنید.");
      return;
    }
    if (form.due.trim() && !due) {
      setError("تاریخ سررسید شمسی معتبر نیست.");
      return;
    }
    const bad = files.find((file) => !isAllowedUpload(file, true));
    if (bad) {
      setError("مستند باید عکس یا PDF و حداکثر ۱۰ مگابایت باشد.");
      return;
    }
    setBusy(true);
    const paths: string[] = [];
    for (const file of files) {
      const path = `company/${crypto.randomUUID()}.${fileExt(file)}`;
      const ok = await uploadViaServer("finance-docs", path, file);
      if (!ok) {
        setBusy(false);
        setError("بارگذاری مستند انجام نشد؛ اینترنت را بررسی و دوباره تلاش کنید.");
        return;
      }
      paths.push(path);
    }
    const { error: insertError } = editingId
      ? await supabase
          .from("company_expenses")
          .update({
            expense_date: date,
            category: form.category,
            title: form.title.trim(),
            payee: form.payee.trim(),
            amount_rial: amount,
            method: form.method,
            reference_no: form.ref.trim() || null,
            due_date: due,
            note: form.note.trim() || null,
            attachment_paths: [...keepPaths, ...paths],
          })
          .eq("id", editingId)
      : await supabase.from("company_expenses").insert({
          expense_date: date,
          category: form.category,
          title: form.title.trim(),
          payee: form.payee.trim(),
          amount_rial: amount,
          method: form.method,
          reference_no: form.ref.trim() || null,
          due_date: due,
          note: form.note.trim() || null,
          attachment_paths: paths,
        });
    setBusy(false);
    if (insertError) {
      console.error("Unable to record a company expense.", insertError);
      setError(
        editingId
          ? "ویرایش هزینه انجام نشد؛ دسترسی مالی را بررسی کنید."
          : "ثبت هزینه انجام نشد؛ دسترسی مالی را بررسی کنید.",
      );
      return;
    }
    setFiles([]);
    setKeepPaths([]);
    setForm(emptyForm());
    setMsg(editingId ? "هزینه ویرایش شد." : "هزینه ثبت شد.");
    setEditingId(null);
    await load();
  }

  function startEdit(expense: CompanyExpense) {
    setError("");
    setMsg("");
    setEditingId(expense.id);
    setKeepPaths(expense.attachment_paths ?? []);
    setFiles([]);
    setForm({
      date: formatPersianDate(expense.expense_date),
      category: (expense.category as CategoryKey) ?? "other",
      title: expense.title,
      payee: expense.payee,
      amount: formatThousandsInput(String(Number(expense.amount_rial))),
      method: (expense.method in expenseMethods
        ? expense.method
        : "transfer") as keyof typeof expenseMethods,
      ref: expense.reference_no ?? "",
      due: expense.due_date ? formatPersianDate(expense.due_date) : "",
      note: expense.note ?? "",
    });
  }

  function cancelEdit() {
    setEditingId(null);
    setKeepPaths([]);
    setFiles([]);
    setForm(emptyForm());
  }

  async function remove(expense: CompanyExpense) {
    if (!isAdmin) return;
    if (
      !window.confirm(
        `این هزینه حذف شود؟\n${expense.title} — ${fa(Number(expense.amount_rial))} ریال`,
      )
    )
      return;
    setError("");
    const { error: deleteError } = await supabase
      .from("company_expenses")
      .delete()
      .eq("id", expense.id);
    if (deleteError) {
      setError("حذف هزینه انجام نشد.");
      return;
    }
    const paths = (expense.attachment_paths ?? []).filter(Boolean);
    if (paths.length > 0) await deleteFilesViaServer("finance-docs", paths);
    setMsg("هزینه حذف شد.");
    await load();
  }

  async function openAttachment(path: string) {
    const url = await fileUrlViaServer("finance-docs", path);
    if (!url) {
      setError("مستند باز نشد؛ دوباره تلاش کنید.");
      return;
    }
    setPreview({ url, pdf: path.toLowerCase().endsWith(".pdf") });
  }

  function exportCsv() {
    const head = [
      "تاریخ",
      "دسته",
      "شرح هزینه",
      "طرف حساب",
      "مبلغ (ریال)",
      "روش پرداخت",
      "شماره سند/چک",
      "سررسید",
      "یادداشت",
      "تعداد مستند",
    ];
    const lines = shown.map((row) =>
      [
        formatPersianDate(row.expense_date),
        expenseCategories[row.category as CategoryKey] ?? row.category,
        row.title,
        row.payee,
        Number(row.amount_rial || 0),
        expenseMethods[row.method as keyof typeof expenseMethods] ?? row.method,
        row.reference_no ?? "",
        row.due_date ? formatPersianDate(row.due_date) : "",
        row.note ?? "",
        (row.attachment_paths ?? []).length,
      ]
        .map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`)
        .join(","),
    );
    const blob = new Blob(["\uFEFF" + [head.join(","), ...lines].join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const anchor = document.createElement("a");
    anchor.href = URL.createObjectURL(blob);
    anchor.download = "company-expenses.csv";
    anchor.click();
  }

  return (
    <div className="space-y-4" dir="rtl">
      {preview && (
        <div className="fixed inset-0 z-50 flex flex-col bg-background/95 p-3">
          <div className="mb-2 flex gap-3">
            <button
              type="button"
              className="rounded border px-3 py-1 text-sm"
              onClick={() => setPreview(null)}
            >
              بستن
            </button>
            <a href={preview.url} download className="rounded border px-3 py-1 text-sm">
              دانلود مستند
            </a>
          </div>
          {preview.pdf ? (
            <iframe
              title="مستند هزینه"
              src={preview.url}
              className="flex-1 rounded border bg-card"
            />
          ) : (
            <img
              src={preview.url}
              alt="مستند هزینه"
              className="mx-auto max-h-full max-w-full object-contain"
            />
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">هزینه‌های جاری شرکت</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            هزینه‌های غیرپروژه‌ای مثل اجاره، حقوق، پرداخت به ارگان‌ها و خرج دفتر؛ برای هر پرداخت
            می‌توانید فاکتور، قبض یا رسید را پیوست کنید.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={exportCsv} disabled={shown.length === 0}>
          اکسل هزینه‌های نمایش‌داده‌شده
        </Button>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      {msg && (
        <p role="status" className="rounded-lg border bg-secondary/50 p-3 text-sm">
          {msg}
        </p>
      )}

      {dueCheques.length > 0 && (
        <p
          role="status"
          className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm leading-6 text-amber-700 dark:text-amber-400"
        >
          {fa(dueCheques.length)} چک شرکت سررسیدشده یا تا ۷ روز آینده:{" "}
          {dueCheques
            .slice(0, 4)
            .map(
              ({ row, days }) =>
                `${row.title} · ${formatPersianDate(row.due_date!)} · ${fa(Number(row.amount_rial))} ریال (${
                  days < 0 ? `${fa(Math.abs(days))} روز گذشته` : `${fa(days)} روز مانده`
                })`,
            )
            .join("، ")}
          {dueCheques.length > 4 && ` و ${fa(dueCheques.length - 4)} چک دیگر`}
        </p>
      )}

      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        <div className="rounded-xl border bg-card p-3">
          <p className="text-xs text-muted-foreground">جمع هزینه‌های نمایش‌داده‌شده</p>
          <p className="mt-1 text-lg font-bold text-destructive">{fa(totals.total)} ریال</p>
        </div>
        <div className="rounded-xl border bg-card p-3">
          <p className="text-xs text-muted-foreground">تعداد اسناد</p>
          <p className="mt-1 text-lg font-bold">{fa(totals.count)}</p>
        </div>
        <div className="rounded-xl border bg-card p-3">
          <p className="text-xs text-muted-foreground">جمع هزینهٔ ماه جاری</p>
          <p className="mt-1 text-lg font-bold">{fa(totals.month)} ریال</p>
        </div>
        <div className="rounded-xl border bg-card p-3">
          <p className="text-xs text-muted-foreground">بیشترین دستهٔ هزینه</p>
          <p className="mt-1 text-sm font-bold">{totals.topCategory}</p>
        </div>
      </div>

      <form onSubmit={submit} className="grid gap-2 rounded-xl border bg-card p-3 md:grid-cols-4">
        {editingId && (
          <p className="text-xs text-primary md:col-span-4">
            در حال ویرایش هزینه؛ پس از تغییر، «ذخیرهٔ ویرایش» را بزنید.
            <Button type="button" size="sm" variant="ghost" onClick={cancelEdit}>
              لغو ویرایش
            </Button>
          </p>
        )}
        <Input
          aria-label="تاریخ هزینه"
          value={form.date}
          onChange={(event) => set("date", event.target.value)}
          placeholder="تاریخ ۱۴۰۵/۰۹/۱۶"
        />
        <select
          aria-label="دستهٔ هزینه"
          className={sel}
          value={form.category}
          onChange={(event) => set("category", event.target.value as CategoryKey)}
        >
          {Object.entries(expenseCategories).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        <Input
          aria-label="شرح هزینه"
          value={form.title}
          maxLength={200}
          onChange={(event) => set("title", event.target.value)}
          placeholder="شرح هزینه (مثلاً اجارهٔ دفتر مهر)"
        />
        <Input
          aria-label="طرف حساب"
          value={form.payee}
          maxLength={200}
          onChange={(event) => set("payee", event.target.value)}
          placeholder="طرف حساب: ارگان، شخص یا شرکت"
        />
        <MoneyInput
          aria-label="مبلغ به ریال"
          value={form.amount}
          onChange={(value) => set("amount", value)}
          placeholder="مبلغ (ریال)"
        />
        <select
          aria-label="روش پرداخت"
          className={sel}
          value={form.method}
          onChange={(event) => set("method", event.target.value as keyof typeof expenseMethods)}
        >
          {Object.entries(expenseMethods).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        <Input
          aria-label="شماره سند یا چک"
          value={form.ref}
          onChange={(event) => set("ref", event.target.value)}
          placeholder="شماره فاکتور / قبض / چک"
        />
        <Input
          aria-label="سررسید (اختیاری)"
          inputMode="numeric"
          value={form.due}
          onChange={(event) => set("due", event.target.value)}
          placeholder="سررسید چک (اختیاری)"
        />
        <Input
          aria-label="یادداشت"
          className="md:col-span-2"
          value={form.note}
          onChange={(event) => set("note", event.target.value)}
          placeholder="یادداشت (اختیاری)"
        />
        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-dashed border-primary/40 bg-primary/5 px-3 py-2 text-sm font-semibold text-primary transition hover:border-primary hover:bg-primary/10 md:col-span-2">
          <Paperclip className="size-4 text-[var(--lux-navy)]" aria-hidden />
          انتخاب مستندات پرداخت (عکس یا PDF، تا ۵ فایل)
          <input
            type="file"
            multiple
            accept="image/*,application/pdf"
            className="hidden"
            onChange={(event) => setFiles(Array.from(event.target.files ?? []).slice(0, 5))}
          />
        </label>
        {keepPaths.length > 0 && (
          <p className="text-xs text-muted-foreground md:col-span-4">
            {fa(keepPaths.length)} مستند فعلی نگه داشته می‌شود.
          </p>
        )}
        {files.length > 0 && (
          <p className="text-xs text-muted-foreground md:col-span-4">
            {files.map((file) => file.name).join("، ")}
          </p>
        )}
        <Button type="submit" disabled={busy}>
          {busy ? "در حال ذخیره…" : editingId ? "ذخیرهٔ ویرایش" : "ثبت هزینه"}
        </Button>
      </form>

      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="فیلتر دسته"
          className={sel}
          value={categoryFilter}
          onChange={(event) => setCategoryFilter(event.target.value as "all" | CategoryKey)}
        >
          <option value="all">همهٔ دسته‌ها</option>
          {Object.entries(expenseCategories).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        <Input
          aria-label="جستجو"
          className="max-w-xs"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="جستجو در شرح، طرف حساب یا شماره سند"
        />
        {(categoryFilter !== "all" || search.trim()) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setCategoryFilter("all");
              setSearch("");
            }}
          >
            پاک‌کردن فیلتر
          </Button>
        )}
      </div>

      <div className="overflow-x-auto rounded-xl border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-secondary/50 text-xs">
            <tr>
              {[
                "تاریخ",
                "دسته",
                "شرح",
                "طرف حساب",
                "مبلغ (ریال)",
                "روش / شماره",
                "مستندات",
                "",
              ].map((head) => (
                <th key={head} className="p-2 text-right">
                  {head}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={8} className="p-4 text-center text-muted-foreground">
                  در حال بارگیری…
                </td>
              </tr>
            )}
            {!loading && shown.length === 0 && (
              <tr>
                <td colSpan={8} className="p-4 text-center text-muted-foreground">
                  هزینه‌ای ثبت نشده است.
                </td>
              </tr>
            )}
            {shown.map((expense) => (
              <tr key={expense.id} className="border-t align-top">
                <td className="p-2 whitespace-nowrap">{formatPersianDate(expense.expense_date)}</td>
                <td className="p-2 text-xs">
                  {expenseCategories[expense.category as CategoryKey] ?? expense.category}
                </td>
                <td className="p-2">
                  {expense.title}
                  {expense.note && <p className="text-xs text-muted-foreground">{expense.note}</p>}
                </td>
                <td className="p-2">{expense.payee}</td>
                <td className="p-2 font-semibold text-destructive">
                  {fa(Number(expense.amount_rial))}
                </td>
                <td className="p-2 text-xs">
                  {expenseMethods[expense.method as keyof typeof expenseMethods] ?? expense.method}
                  {expense.reference_no && ` · ${expense.reference_no}`}
                  {expense.due_date && ` · سررسید ${formatPersianDate(expense.due_date)}`}
                </td>
                <td className="p-2 text-xs">
                  {(expense.attachment_paths ?? []).length === 0 ? (
                    <span className="text-muted-foreground">بدون مستند</span>
                  ) : (
                    (expense.attachment_paths ?? []).map((path, index) => (
                      <button
                        key={path}
                        type="button"
                        className="mr-1 text-primary underline"
                        onClick={() => void openAttachment(path)}
                      >
                        مستند {fa(index + 1)}
                      </button>
                    ))
                  )}
                </td>
                <td className="p-2">
                  {isAdmin && (
                    <span className="flex gap-1 whitespace-nowrap">
                      <Button size="sm" variant="outline" onClick={() => startEdit(expense)}>
                        ویرایش
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive"
                        onClick={() => void remove(expense)}
                      >
                        حذف
                      </Button>
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
