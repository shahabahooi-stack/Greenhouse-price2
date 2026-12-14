import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase, selectBatch } from "@/integrations/store/client";
import type { AppRole } from "@/integrations/supabase/roles";
import { formatPersianDate, parsePersianDate, todayPersianDate } from "@/lib/erp-operations";

type Tx = {
  id: string;
  project_id: string;
  tx_date: string;
  direction: "in" | "out";
  amount_rial: number | string;
  method: string;
  counterparty: string;
  category: string;
  description: string;
  reference_no: string | null;
  is_official: boolean;
  voided_at: string | null;
  attachment_paths: string[];
};

type Expense = {
  id: string;
  expense_date: string;
  category: string;
  title: string;
  payee: string;
  amount_rial: number | string;
  method: string;
  reference_no: string | null;
  attachment_paths: string[];
};

type Invoice = {
  id: string;
  number: string;
  kind: "official" | "informal";
  invoice_date: string;
  total: number | string;
  project_id: string | null;
  buyer?: { name?: string };
};

type ProjectRow = { id: string; name: string; customer_name?: string };

const companyCategories: Record<string, string> = {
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
};

const projectCategories: Record<string, string> = {
  materials: "مصالح",
  labor: "دستمزد",
  transport: "حمل",
  install: "نصب",
  other: "سایر",
};

const methods: Record<string, string> = {
  cash: "نقد",
  card: "کارت",
  transfer: "حواله",
  cheque: "چک",
};

const fa = (n: number) => new Intl.NumberFormat("fa-IR").format(Math.round(n));
const sel = "h-10 rounded-md border border-input bg-background px-2 text-sm";
const csvCell = (value: unknown) => `"${String(value ?? "").replace(/"/g, '""')}"`;

type Preset = "month" | "quarter" | "year" | "all" | "custom";
const presets: { key: Preset; label: string }[] = [
  { key: "month", label: "این ماه" },
  { key: "quarter", label: "۳ ماه اخیر" },
  { key: "year", label: "امسال" },
  { key: "all", label: "همه" },
  { key: "custom", label: "بازهٔ دلخواه" },
];

function persianMonthsAgo(monthsAgo: number) {
  const [yearText, monthText] = todayPersianDate().split("/");
  const year = Number(yearText ?? 0);
  let targetYear = year;
  let targetMonth = Number(monthText ?? 1) - monthsAgo;
  while (targetMonth <= 0) {
    targetMonth += 12;
    targetYear -= 1;
  }
  return `${targetYear}/${String(targetMonth).padStart(2, "0")}/01`;
}

const monthOf = (iso: string) => formatPersianDate(iso).slice(0, 7);

export function FinancialReportsModule({ role }: { role: AppRole }) {
  const isAdmin = role === "admin";
  const [txs, setTxs] = useState<Tx[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [preset, setPreset] = useState<Preset>("year");
  const [customFrom, setCustomFrom] = useState(persianMonthsAgo(2));
  const [customTo, setCustomTo] = useState(todayPersianDate());

  const load = useCallback(async () => {
    setLoading(true);
    const [txResult, expenseResult, invoiceResult, projectResult] = await selectBatch([
      supabase.from("project_transactions").select("*").order("tx_date", { ascending: false }),
      supabase.from("company_expenses").select("*").order("expense_date", { ascending: false }),
      supabase.from("sales_invoices").select("*").order("invoice_date", { ascending: false }),
      supabase.from("projects").select("id,name,customer_name"),
    ]);
    const failure =
      txResult.error ?? expenseResult.error ?? invoiceResult.error ?? projectResult.error;
    if (failure) {
      console.error("Unable to load financial report data.", failure);
      setError("گزارش بارگیری نشد؛ دسترسی مالی را بررسی کنید.");
    }
    setTxs((txResult.data ?? []) as unknown as Tx[]);
    setExpenses((expenseResult.data ?? []) as unknown as Expense[]);
    setInvoices((invoiceResult.data ?? []) as unknown as Invoice[]);
    setProjects((projectResult.data ?? []) as unknown as ProjectRow[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const range = useMemo(() => {
    const nowIso = new Date().toISOString().slice(0, 10);
    if (preset === "all")
      return { from: null as string | null, to: null as string | null, invalid: false };
    if (preset === "custom") {
      const from = customFrom.trim() ? parsePersianDate(customFrom) : null;
      const to = customTo.trim() ? parsePersianDate(customTo) : null;
      const invalid = (customFrom.trim() !== "" && !from) || (customTo.trim() !== "" && !to);
      return { from, to, invalid };
    }
    const year = todayPersianDate().split("/")[0];
    const start =
      preset === "month"
        ? persianMonthsAgo(0)
        : preset === "quarter"
          ? persianMonthsAgo(2)
          : `${year}/01/01`;
    return { from: parsePersianDate(start), to: nowIso, invalid: false };
  }, [preset, customFrom, customTo]);

  const inRange = useCallback(
    (iso: string | null | undefined) => {
      if (!iso) return false;
      if (range.from && iso < range.from) return false;
      if (range.to && iso > range.to) return false;
      return true;
    },
    [range.from, range.to],
  );

  const report = useMemo(() => {
    const liveTxs = txs.filter((tx) => !tx.voided_at && inRange(tx.tx_date));
    const incomeRows = liveTxs.filter((tx) => tx.direction === "in");
    const projectCostRows = liveTxs.filter((tx) => tx.direction === "out");
    const companyRows = expenses.filter((row) => inRange(row.expense_date));
    const invoiceRows = invoices.filter((row) => inRange(row.invoice_date));

    const sum = (rows: { amount_rial: number | string }[]) =>
      rows.reduce((total, row) => total + Number(row.amount_rial || 0), 0);

    const income = sum(incomeRows);
    const projectCost = sum(projectCostRows);
    const companyCost = sum(companyRows);
    const cost = projectCost + companyCost;

    const group = (
      rows: { category: string; amount_rial: number | string }[],
      labels: Record<string, string>,
    ) => {
      const map = new Map<string, number>();
      for (const row of rows) {
        const key = row.category || "other";
        map.set(key, (map.get(key) ?? 0) + Number(row.amount_rial || 0));
      }
      return [...map.entries()]
        .map(([key, amount]) => ({ key, label: labels[key] ?? key, amount }))
        .sort((a, b) => b.amount - a.amount);
    };

    const byMonth = new Map<string, { income: number; project: number; company: number }>();
    const bucket = (month: string) => {
      const current = byMonth.get(month) ?? { income: 0, project: 0, company: 0 };
      byMonth.set(month, current);
      return current;
    };
    for (const row of incomeRows)
      bucket(monthOf(row.tx_date)).income += Number(row.amount_rial || 0);
    for (const row of projectCostRows)
      bucket(monthOf(row.tx_date)).project += Number(row.amount_rial || 0);
    for (const row of companyRows)
      bucket(monthOf(row.expense_date)).company += Number(row.amount_rial || 0);

    const projectName = (id: string | null) =>
      projects.find((project) => project.id === id)?.name ?? "بدون پروژه";
    const byProject = new Map<string, { income: number; cost: number }>();
    const projectBucket = (id: string) => {
      const current = byProject.get(id) ?? { income: 0, cost: 0 };
      byProject.set(id, current);
      return current;
    };
    for (const row of incomeRows)
      projectBucket(row.project_id).income += Number(row.amount_rial || 0);
    for (const row of projectCostRows)
      projectBucket(row.project_id).cost += Number(row.amount_rial || 0);

    return {
      income,
      projectCost,
      companyCost,
      cost,
      profit: income - cost,
      count: incomeRows.length + projectCostRows.length + companyRows.length,
      invoiced: invoiceRows.reduce((total, row) => total + Number(row.total || 0), 0),
      invoiceCount: invoiceRows.length,
      companyBreakdown: group(companyRows, companyCategories),
      projectBreakdown: group(projectCostRows, projectCategories),
      months: [...byMonth.entries()]
        .map(([month, values]) => ({
          month,
          ...values,
          net: values.income - values.project - values.company,
        }))
        .sort((a, b) => a.month.localeCompare(b.month)),
      projects: [...byProject.entries()]
        .map(([id, values]) => ({
          id,
          name: projectName(id),
          ...values,
          net: values.income - values.cost,
        }))
        .sort((a, b) => b.income - a.income),
    };
  }, [txs, expenses, invoices, projects, inRange]);

  function exportCsv() {
    const head = [
      "تاریخ",
      "نوع",
      "دسته",
      "شرح",
      "طرف حساب / پروژه",
      "مبلغ (ریال)",
      "روش",
      "شماره سند",
      "مستندات",
    ];
    const lines: string[] = [];
    const projectName = (id: string | null) =>
      projects.find((project) => project.id === id)?.name ?? "بدون پروژه";
    for (const row of txs) {
      if (row.voided_at || !inRange(row.tx_date)) continue;
      lines.push(
        [
          formatPersianDate(row.tx_date),
          row.direction === "in" ? "درآمد" : "مخارج پروژه",
          row.direction === "in"
            ? row.is_official
              ? "درآمد رسمی"
              : "درآمد غیررسمی"
            : (projectCategories[row.category] ?? row.category),
          row.description,
          `${row.counterparty} — ${projectName(row.project_id)}`,
          Number(row.amount_rial || 0),
          methods[row.method] ?? row.method,
          row.reference_no ?? "",
          (row.attachment_paths ?? []).length,
        ]
          .map(csvCell)
          .join(","),
      );
    }
    for (const row of expenses) {
      if (!inRange(row.expense_date)) continue;
      lines.push(
        [
          formatPersianDate(row.expense_date),
          "هزینهٔ شرکت",
          companyCategories[row.category] ?? row.category,
          row.title,
          row.payee,
          Number(row.amount_rial || 0),
          methods[row.method] ?? row.method,
          row.reference_no ?? "",
          (row.attachment_paths ?? []).length,
        ]
          .map(csvCell)
          .join(","),
      );
    }
    for (const row of invoices) {
      if (!inRange(row.invoice_date)) continue;
      lines.push(
        [
          formatPersianDate(row.invoice_date),
          "فاکتور فروش",
          row.kind === "official" ? "رسمی" : "غیررسمی",
          `فاکتور ${row.number}`,
          row.buyer?.name ?? "",
          Number(row.total || 0),
          "",
          row.number,
          "",
        ]
          .map(csvCell)
          .join(","),
      );
    }
    const blob = new Blob(["\uFEFF" + [head.map((h) => `"${h}"`).join(","), ...lines].join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const anchor = document.createElement("a");
    anchor.href = URL.createObjectURL(blob);
    anchor.download = "financial-report.csv";
    anchor.click();
  }

  const card = (label: string, value: number, tone = "") => (
    <div className="rounded-xl border bg-card p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`mt-1 text-lg font-bold ${tone}`}>{fa(value)} ریال</p>
    </div>
  );

  return (
    <div className="space-y-4" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">گزارش درآمد و مخارج</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            درآمد پروژه‌ها، مخارج پروژه‌ای و هزینه‌های جاری شرکت در یک نگاه؛ با بازهٔ زمانی، تفکیک
            ماهانه و خروجی اکسل.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={exportCsv}
          disabled={report.count + report.invoiceCount === 0}
        >
          اکسل گزارش ({fa(report.count + report.invoiceCount)} ردیف)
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

      <div className="flex flex-wrap items-end gap-2 rounded-xl border bg-card p-3">
        <div className="flex flex-wrap gap-1">
          {presets.map((item) => (
            <Button
              key={item.key}
              size="sm"
              variant={preset === item.key ? "default" : "outline"}
              onClick={() => setPreset(item.key)}
            >
              {item.label}
            </Button>
          ))}
        </div>
        {preset === "custom" && (
          <div className="flex flex-wrap items-center gap-2">
            <Input
              aria-label="از تاریخ"
              className="w-32"
              inputMode="numeric"
              value={customFrom}
              onChange={(event) => setCustomFrom(event.target.value)}
              placeholder="از ۱۴۰۵/۰۷/۰۱"
            />
            <Input
              aria-label="تا تاریخ"
              className="w-32"
              inputMode="numeric"
              value={customTo}
              onChange={(event) => setCustomTo(event.target.value)}
              placeholder="تا ۱۴۰۵/۰۹/۳۰"
            />
          </div>
        )}
        <p className="text-[11px] text-muted-foreground">
          {preset === "all"
            ? "تمام تاریخ‌ها"
            : range.from && range.to
              ? `${formatPersianDate(range.from)} تا ${formatPersianDate(range.to)}`
              : range.from
                ? `از ${formatPersianDate(range.from)}`
                : range.to
                  ? `تا ${formatPersianDate(range.to)}`
                  : "بازهٔ نامعتبر"}
        </p>
        <Button variant="ghost" size="sm" onClick={() => void load()} disabled={loading}>
          {loading ? "در حال بارگیری…" : "به‌روزرسانی"}
        </Button>
      </div>

      {range.invalid && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
        >
          تاریخ‌های بازهٔ دلخواه معتبر نیستند؛ قالب درست مانند ۱۴۰۵/۰۷/۰۱ است.
        </p>
      )}

      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {card("جمع درآمد (دریافتی‌ها)", report.income, "text-primary")}
        {card("مخارج پروژه‌ها", report.projectCost, "text-destructive")}
        {card("هزینه‌های جاری شرکت", report.companyCost, "text-destructive")}
        {card(
          report.profit >= 0 ? "مانده مثبت دوره" : "کمبود دوره",
          Math.abs(report.profit),
          report.profit >= 0 ? "text-primary" : "text-destructive",
        )}
      </div>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {card("جمع مخارج دوره", report.cost, "text-destructive")}
        {card("فاکتورهای فروش صادرشده", report.invoiced)}
        <div className="rounded-xl border bg-card p-3">
          <p className="text-xs text-muted-foreground">تعداد اسناد مالی دوره</p>
          <p className="mt-1 text-lg font-bold">{fa(report.count)}</p>
        </div>
        <div className="rounded-xl border bg-card p-3">
          <p className="text-xs text-muted-foreground">تعداد فاکتور فروش</p>
          <p className="mt-1 text-lg font-bold">{fa(report.invoiceCount)}</p>
          <p className="mt-1 text-[10px] text-muted-foreground">
            ارقام فاکتور در ماندهٔ دوره حساب نمی‌شود تا با دریافتی‌ها دوبار شمرده نشود.
          </p>
        </div>
      </div>

      <section className="space-y-2">
        <h3 className="text-sm font-bold">گزارش ماهانه</h3>
        <div className="overflow-x-auto rounded-xl border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-secondary/50 text-xs">
              <tr>
                {["ماه", "درآمد", "مخارج پروژه", "هزینهٔ شرکت", "جمع مخارج", "مانده"].map(
                  (head) => (
                    <th key={head} className="p-2 text-right">
                      {head}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {report.months.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-4 text-center text-muted-foreground">
                    در این بازه سندی ثبت نشده است.
                  </td>
                </tr>
              )}
              {report.months.map((row) => (
                <tr key={row.month} className="border-t">
                  <td className="p-2 whitespace-nowrap">{row.month}</td>
                  <td className="p-2 text-primary">{fa(row.income)}</td>
                  <td className="p-2">{fa(row.project)}</td>
                  <td className="p-2">{fa(row.company)}</td>
                  <td className="p-2 text-destructive">{fa(row.project + row.company)}</td>
                  <td
                    className={`p-2 font-semibold ${row.net >= 0 ? "text-primary" : "text-destructive"}`}
                  >
                    {fa(row.net)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-3 lg:grid-cols-2">
        <section className="space-y-2">
          <h3 className="text-sm font-bold">هزینه‌های جاری شرکت به تفکیک دسته</h3>
          <div className="overflow-x-auto rounded-xl border bg-card">
            <table className="w-full text-sm">
              <tbody>
                {report.companyBreakdown.length === 0 && (
                  <tr>
                    <td className="p-3 text-center text-muted-foreground">
                      هزینهٔ شرکتی در این بازه نیست.
                    </td>
                  </tr>
                )}
                {report.companyBreakdown.map((row) => (
                  <tr key={row.key} className="border-t">
                    <td className="p-2">{row.label}</td>
                    <td className="p-2 text-left font-semibold text-destructive">
                      {fa(row.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="space-y-2">
          <h3 className="text-sm font-bold">مخارج پروژه‌ها به تفکیک دسته</h3>
          <div className="overflow-x-auto rounded-xl border bg-card">
            <table className="w-full text-sm">
              <tbody>
                {report.projectBreakdown.length === 0 && (
                  <tr>
                    <td className="p-3 text-center text-muted-foreground">
                      مخارج پروژه‌ای در این بازه نیست.
                    </td>
                  </tr>
                )}
                {report.projectBreakdown.map((row) => (
                  <tr key={row.key} className="border-t">
                    <td className="p-2">{row.label}</td>
                    <td className="p-2 text-left font-semibold text-destructive">
                      {fa(row.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section className="space-y-2">
        <h3 className="text-sm font-bold">به تفکیک پروژه</h3>
        <div className="overflow-x-auto rounded-xl border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-secondary/50 text-xs">
              <tr>
                {["پروژه", "درآمد", "مخارج", "مانده"].map((head) => (
                  <th key={head} className="p-2 text-right">
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {report.projects.length === 0 && (
                <tr>
                  <td colSpan={4} className="p-4 text-center text-muted-foreground">
                    در این بازه سند پروژه‌ای ثبت نشده است.
                  </td>
                </tr>
              )}
              {report.projects.map((row) => (
                <tr key={row.id} className="border-t">
                  <td className="p-2">{row.name}</td>
                  <td className="p-2 text-primary">{fa(row.income)}</td>
                  <td className="p-2 text-destructive">{fa(row.cost)}</td>
                  <td
                    className={`p-2 font-semibold ${row.net >= 0 ? "text-primary" : "text-destructive"}`}
                  >
                    {fa(row.net)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!isAdmin && (
          <p className="text-[11px] text-muted-foreground">
            این گزارش برای مدیر ارشد و حسابدار سامانه باز است؛ بقیهٔ نقش‌ها آن را نمی‌بینند.
          </p>
        )}
      </section>
    </div>
  );
}
