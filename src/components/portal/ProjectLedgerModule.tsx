import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Building2,
  CalendarClock,
  FileSpreadsheet,
  Landmark,
  LayoutDashboard,
  Paperclip,
  Plus,
  Receipt,
  Scale,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase, selectBatch } from "@/integrations/store/client";
import {
  uploadViaServer,
  deleteFilesViaServer,
  fileUrlViaServer,
  fileExt,
  isAllowedUpload,
} from "@/lib/storage-proxy";
import type { Database } from "@/integrations/store/compat";
import type { AppRole } from "@/integrations/supabase/roles";
import {
  formatPersianDate,
  formatThousandsInput,
  parseAmountInput,
  parsePersianDate,
  todayPersianDate,
} from "@/lib/erp-operations";
import { Chip, Empty, Panel, SelectInput, Stat } from "@/components/workdesk/ui";
import { FinancialModules } from "@/components/portal/FinancialModules";
import { MoneyInput } from "@/components/portal/MoneyInput";
import { InvoiceModule } from "@/components/portal/InvoiceModule";
import { CompanyExpensesModule } from "@/components/portal/CompanyExpensesModule";
import { FinancialReportsModule } from "@/components/portal/FinancialReportsModule";

type Project = Database["public"]["Tables"]["projects"]["Row"];
type Tx = Database["public"]["Tables"]["project_transactions"]["Row"];
type Contract = { id: string; project_id: string; total_amount: number; status: string };

const methods = { cash: "نقد", card: "کارت", transfer: "حواله", cheque: "چک" } as const;
const categories = {
  materials: "مصالح",
  labor: "دستمزد",
  transport: "حمل",
  install: "نصب",
  other: "سایر",
} as const;
const parties = { customer: "مشتری", supplier: "تأمین‌کننده", other: "سایر" } as const;

const fa = (n: number) => new Intl.NumberFormat("fa-IR").format(Math.round(n));
const sel = "h-10 rounded-xl border border-input bg-card px-2 text-sm";

export function ledgerSummary(txs: Tx[], contract: number | null) {
  const live = txs.filter((t) => !t.voided_at);
  const sum = (d: "in" | "out") =>
    live.filter((t) => t.direction === d).reduce((s, t) => s + Number(t.amount_rial), 0);
  const received = sum("in");
  const paid = sum("out");
  return {
    received,
    paid,
    receivable: contract == null ? null : contract - received,
    profit: (contract ?? received) - paid,
  };
}

/** مبلغ کوتاه‌شده برای کارت‌های آماری؛ ریال و تومان هر دو خواناتر می‌شوند. */
function money(rial: number | null) {
  if (rial == null) return "—";
  const abs = Math.abs(rial);
  if (abs >= 1_000_000_000) return `${fa(rial / 1_000_000_000)} میلیارد ریال`;
  if (abs >= 1_000_000) return `${fa(rial / 1_000_000)} میلیون ریال`;
  return `${fa(rial)} ریال`;
}

function dueDays(value: string | null) {
  if (!value) return null;
  return Math.ceil((new Date(value).getTime() - Date.now()) / 864e5);
}

/** کارت آماری اصلی صفحه: آیکن، عدد بزرگ و یک توضیح کوتاه. */
function Metric({
  icon,
  label,
  value,
  hint,
  tone = "text-foreground",
  accent = "bg-primary/10 text-primary",
}: {
  icon: ReactNode;
  label: string;
  value: string;
  hint?: string;
  tone?: string;
  accent?: string;
}) {
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-border/60 bg-card/90 p-4 shadow-soft transition hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-elegant">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-semibold text-muted-foreground">{label}</p>
        <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${accent}`}>
          {icon}
        </span>
      </div>
      <p
        className={`mt-2 font-display text-[22px] font-extrabold tabular-nums leading-tight ${tone}`}
      >
        {value}
      </p>
      {hint && <p className="mt-1 text-[10.5px] leading-5 text-muted-foreground">{hint}</p>}
      <span className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 origin-right scale-x-0 bg-gradient-to-l from-primary/60 to-transparent transition-transform duration-300 group-hover:scale-x-100" />
    </div>
  );
}

export function ProjectLedgerModule({ role }: { role: AppRole }) {
  const isAdmin = role === "admin";
  const seesInformal = isAdmin || role === "accountant";
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [projects, setProjects] = useState<Project[]>([]);
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [txs, setTxs] = useState<Tx[]>([]);
  const [companyExpenses, setCompanyExpenses] = useState(0);
  const [companyExpenseCheques, setCompanyExpenseCheques] = useState<
    { title: string; amount: number; due: string; days: number }[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("overview");
  const canEdit = isAdmin || role === "accountant";
  const [editingId, setEditingId] = useState<string | null>(null);
  const [keepPaths, setKeepPaths] = useState<string[]>([]);
  // رشتهٔ خالی یعنی «همهٔ پروژه‌ها»؛ صفحهٔ حسابداری اول از همه شرکت را نشان می‌دهد و
  // انتخاب پروژه فقط یک فیلتر اختیاری داخل دفتر کل است.
  const [projectFilter, setProjectFilter] = useState("");
  // انتخابی که فقط برای فاکتور و قرارداد لازم است؛ هیچ بخش دیگری به آن وابسته نیست.
  const [documentProject, setDocumentProject] = useState("");
  const [filter, setFilter] = useState<"all" | "official" | "informal">("all");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [form, setForm] = useState({
    projectId: "",
    date: todayPersianDate(),
    direction: "in" as "in" | "out",
    official: true,
    amount: "",
    method: "transfer" as keyof typeof methods,
    ref: "",
    due: "",
    party: "",
    partyType: "customer" as keyof typeof parties,
    category: "other" as keyof typeof categories,
    desc: "",
  });

  const load = useCallback(async () => {
    const [p, t, c] = await selectBatch([
      supabase.from("projects").select("*").order("updated_at", { ascending: false }),
      supabase
        .from("project_transactions")
        .select("*")
        .order("tx_date", { ascending: false })
        .limit(4000),
      supabase
        .from("project_contracts")
        .select("id, project_id, total_amount, status")
        .neq("status", "cancelled")
        .order("created_at", { ascending: false }),
    ]);
    if (p.error) setError("پروژه‌ها بارگیری نشدند.");
    if (t.error) setError("اسناد مالی بارگیری نشدند.");
    setProjects((p.data ?? []) as Project[]);
    setTxs((t.data ?? []) as Tx[]);
    setContracts((c.data ?? []) as Contract[]);
    if (seesInformal) {
      const { data, error: expenseError } = await supabase
        .from("company_expenses")
        .select("title, amount_rial, method, due_date")
        .limit(2000);
      if (expenseError) {
        console.error("Unable to load company expenses.", expenseError);
        setError("هزینه‌های جاری شرکت بارگیری نشدند.");
      }
      const rows = (data ?? []) as {
        title: string;
        amount_rial: number | string;
        method: string;
        due_date: string | null;
      }[];
      setCompanyExpenses(rows.reduce((sum: number, row) => sum + Number(row.amount_rial), 0));
      setCompanyExpenseCheques(
        rows
          .filter((row) => row.method === "cheque" && row.due_date)
          .map((row) => {
            const days =
              dueDays(row.due_date) ??
              Math.ceil((new Date(`${row.due_date}T00:00:00Z`).getTime() - Date.now()) / 864e5);
            return { title: row.title, amount: Number(row.amount_rial), due: row.due_date!, days };
          })
          .filter((item) => Number.isFinite(item.days) && item.days <= 7),
      );
    }
    setLoading(false);
  }, [seesInformal]);

  useEffect(() => {
    void load();
  }, [load]);

  const projectName = (id: string) => projects.find((p) => p.id === id)?.name ?? "پروژهٔ حذف‌شده";
  const contractOf = (id: string) => {
    const row = contracts.find((c) => c.project_id === id);
    return row ? Number(row.total_amount) : null;
  };
  const contractAll = contracts.length
    ? contracts.reduce((sum, c) => sum + Number(c.total_amount), 0)
    : null;

  // خلاصهٔ سطح شرکت: همهٔ پروژه‌ها، بدون وابستگی به انتخاب پروژه.
  const company = useMemo(() => ledgerSummary(txs, contractAll), [txs, contractAll]);
  const companyOutflow = company.paid + (seesInformal ? companyExpenses : 0);
  const companyBalance = company.received - companyOutflow;
  const projectRows = useMemo(
    () =>
      projects
        .map((p) => {
          const rows = txs.filter((t) => t.project_id === p.id);
          const summary = ledgerSummary(rows, contractOf(p.id));
          return { project: p, ...summary, docs: rows.filter((t) => !t.voided_at).length };
        })
        .sort((a, b) => b.received + b.paid - (a.received + a.paid)),
    [projects, txs, contracts],
  );

  const shown = useMemo(
    () =>
      txs.filter(
        (t) =>
          (!projectFilter || t.project_id === projectFilter) &&
          (filter === "all" || (filter === "official") === t.is_official),
      ),
    [txs, projectFilter, filter],
  );
  const contract = projectFilter ? contractOf(projectFilter) : contractAll;
  const summary = useMemo(() => ledgerSummary(shown, contract), [shown, contract]);

  const cheques = useMemo(
    () =>
      txs
        .filter((t) => !t.voided_at && t.method === "cheque" && t.cheque_due_date)
        .map((t) => ({ tx: t, days: dueDays(t.cheque_due_date) ?? 0 }))
        .filter((item) => item.days <= 7)
        .sort((a, b) => a.days - b.days),
    [txs],
  );
  const recent = useMemo(() => txs.filter((t) => !t.voided_at).slice(0, 6), [txs]);
  const spendingByCategory = useMemo(() => {
    const out = new Map<string, number>();
    txs
      .filter((t) => !t.voided_at && t.direction === "out")
      .forEach((t) => out.set(t.category, (out.get(t.category) ?? 0) + Number(t.amount_rial)));
    return [...out.entries()]
      .map(([key, value]) => ({
        key,
        value,
        label: categories[key as keyof typeof categories] ?? key,
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);
  }, [txs]);
  const spendingTotal = spendingByCategory.reduce((sum, item) => sum + item.value, 0);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setMsg("");
    const date = parsePersianDate(form.date);
    const amount = parseAmountInput(form.amount);
    const due = form.method === "cheque" ? parsePersianDate(form.due) : null;
    if (!form.projectId) return setError("برای ثبت سند، پروژهٔ آن را انتخاب کنید.");
    if (!date || !amount) return setError("تاریخ شمسی معتبر و مبلغ را وارد کنید.");
    if (form.method === "cheque" && !due) return setError("سررسید چک را به تاریخ شمسی وارد کنید.");
    const bad = files.find((f) => !isAllowedUpload(f, true));
    if (bad) return setError("پیوست باید عکس یا PDF و حداکثر ۱۰ مگابایت باشد.");
    setBusy(true);

    const paths: string[] = [];
    for (const f of files) {
      const path = `${form.projectId}/${crypto.randomUUID()}.${fileExt(f)}`;
      const ok = await uploadViaServer("finance-docs", path, f);
      if (!ok) {
        setBusy(false);
        return setError("بارگذاری پیوست انجام نشد؛ اینترنت را بررسی و دوباره تلاش کنید.");
      }
      paths.push(path);
    }
    const payload = {
      project_id: form.projectId,
      tx_date: date,
      direction: form.direction,
      is_official: seesInformal ? form.official : true,
      amount_rial: amount,
      method: form.method,
      reference_no: form.ref.trim(),
      cheque_due_date: due,
      counterparty: form.party.trim(),
      counterparty_type: form.partyType,
      category: form.category,
      description: form.desc.trim(),
      attachment_paths: [...keepPaths, ...paths],
    };
    const { error: e2 } = editingId
      ? await supabase.from("project_transactions").update(payload).eq("id", editingId)
      : await supabase.from("project_transactions").insert(payload);
    setBusy(false);
    if (e2)
      return setError(
        editingId
          ? "ویرایش سند انجام نشد؛ دسترسی را بررسی کنید."
          : "ثبت سند انجام نشد؛ دسترسی را بررسی کنید.",
      );
    setFiles([]);
    setKeepPaths([]);
    setForm((f) => ({ ...f, amount: "", ref: "", due: "", desc: "" }));
    setMsg(editingId ? "سند ویرایش شد." : "سند ثبت شد.");
    setEditingId(null);
    void load();
  }

  function startEdit(t: Tx) {
    setError("");
    setMsg("");
    setEditingId(t.id);
    setKeepPaths(t.attachment_paths ?? []);
    setFiles([]);
    setForm({
      projectId: t.project_id,
      date: formatPersianDate(t.tx_date),
      direction: t.direction === "out" ? "out" : "in",
      official: t.is_official,
      amount: formatThousandsInput(String(Number(t.amount_rial))),
      method: (t.method in methods ? t.method : "transfer") as keyof typeof methods,
      ref: t.reference_no ?? "",
      due: t.cheque_due_date ? formatPersianDate(t.cheque_due_date) : "",
      party: t.counterparty ?? "",
      partyType: (t.counterparty_type in parties
        ? t.counterparty_type
        : "other") as keyof typeof parties,
      category: (t.category in categories ? t.category : "other") as keyof typeof categories,
      desc: t.description ?? "",
    });
    setTab("ledger");
  }

  function cancelEdit() {
    setEditingId(null);
    setKeepPaths([]);
    setFiles([]);
    setForm((f) => ({ ...f, amount: "", ref: "", due: "", desc: "" }));
  }

  async function removeTx(t: Tx) {
    if (
      !window.confirm(
        `این سند حذف شود؟\n${projectName(t.project_id)} — ${fa(Number(t.amount_rial))} ریال`,
      )
    )
      return;
    setError("");
    setMsg("");
    const { error: e2 } = await supabase.from("project_transactions").delete().eq("id", t.id);
    if (e2) return setError("حذف سند انجام نشد؛ دسترسی را بررسی کنید.");
    const paths = (t.attachment_paths ?? []).filter(Boolean);
    if (paths.length > 0) await deleteFilesViaServer("finance-docs", paths);
    if (editingId === t.id) cancelEdit();
    setMsg("سند حذف شد.");
    void load();
  }

  async function voidTx(t: Tx) {
    const reason = window.prompt("دلیل ابطال سند:");
    if (!reason?.trim()) return;
    const { error: e2 } = await supabase
      .from("project_transactions")
      .update({ voided_at: new Date().toISOString(), void_reason: reason.trim() })
      .eq("id", t.id);
    if (e2) setError("ابطال انجام نشد.");
    else void load();
  }

  function exportCsv(rows: Tx[], name: string) {
    const head = [
      "تاریخ",
      "پروژه",
      "نوع",
      "ماهیت",
      "مبلغ ریال",
      "روش",
      "پیگیری/چک",
      "سررسید",
      "طرف حساب",
      "دسته",
      "توضیح",
      "وضعیت",
    ];
    const lines = rows.map((t) =>
      [
        formatPersianDate(t.tx_date),
        projectName(t.project_id),
        t.direction === "in" ? "دریافتی" : "پرداختی",
        t.is_official ? "رسمی" : "غیررسمی",
        t.amount_rial,
        methods[t.method as keyof typeof methods],
        t.reference_no,
        t.cheque_due_date ? formatPersianDate(t.cheque_due_date) : "",
        t.counterparty,
        categories[t.category as keyof typeof categories],
        t.description,
        t.voided_at ? `ابطال: ${t.void_reason}` : "معتبر",
      ]
        .map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`)
        .join(","),
    );
    const blob = new Blob(["\uFEFF" + [head.map((h) => `"${h}"`).join(","), ...lines].join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
  }

  const [preview, setPreview] = useState<{ url: string; pdf: boolean } | null>(null);
  async function openAttachment(path: string) {
    const url = await fileUrlViaServer("finance-docs", path);
    if (!url) return setError("پیوست باز نشد.");
    setPreview({ url, pdf: path.toLowerCase().endsWith(".pdf") });
  }

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [k]: v }));
  const projectOptions = [
    { value: "", label: "همهٔ پروژه‌ها (دفتر کل شرکت)" },
    ...projects.map((p) => ({ value: p.id, label: `${p.name} — ${p.customer_name}` })),
  ];
  const documentOptions = [
    { value: "", label: "یک پروژه انتخاب کنید" },
    ...projects.map((p) => ({ value: p.id, label: `${p.name} — ${p.customer_name}` })),
  ];

  const activeProject = projects.find((p) => p.id === projectFilter) ?? null;
  const docProject = projects.find((p) => p.id === documentProject) ?? null;
  const todayLabel = formatPersianDate(new Date().toISOString().slice(0, 10));

  const projectPicker = (kind: "invoices" | "contracts") => (
    <div className="space-y-3 rounded-2xl border border-border/70 bg-card/90 p-3 shadow-soft">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-56 flex-1">
          <p className="mb-1 text-[11px] font-semibold text-muted-foreground">
            {kind === "invoices"
              ? "فاکتور برای کدام پروژه صادر شود؟"
              : "قرارداد برای کدام پروژه ثبت شود؟"}
          </p>
          <SelectInput
            value={documentProject}
            onChange={setDocumentProject}
            options={documentOptions}
            ariaLabel={kind === "invoices" ? "انتخاب پروژهٔ فاکتور" : "انتخاب پروژهٔ قرارداد"}
          />
        </div>
        {docProject ? (
          <div className="flex flex-wrap gap-2 text-[11px]">
            <Chip className="bg-secondary text-secondary-foreground">
              {docProject.customer_name || "بدون کارفرما"}
            </Chip>
            <Chip className="bg-muted text-muted-foreground">
              قرارداد: {money(contractOf(docProject.id))}
            </Chip>
          </div>
        ) : (
          <p className="pb-2 text-[11px] text-muted-foreground">
            این بخش برای هر سند به یک پروژه نیاز دارد؛ بقیهٔ صفحه به پروژه وابسته نیست.
          </p>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-5" dir="rtl">
      {preview && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-background/95 p-3"
          onClick={() => setPreview(null)}
        >
          <div className="mb-2 flex gap-3">
            <button type="button" className="rounded-xl border px-3 py-1 text-sm">
              بستن
            </button>
            <a
              href={preview.url}
              download
              onClick={(e) => e.stopPropagation()}
              className="rounded-xl border px-3 py-1 text-sm"
            >
              دانلود
            </a>
          </div>
          {preview.pdf ? (
            <iframe title="پیوست" src={preview.url} className="flex-1 rounded-2xl border bg-card" />
          ) : (
            <img
              src={preview.url}
              alt="پیوست"
              className="mx-auto max-h-full max-w-full object-contain"
            />
          )}
        </div>
      )}

      <section className="relative overflow-hidden rounded-3xl border border-border/60 bg-gradient-to-l from-primary/14 via-card to-card p-5 shadow-soft sm:p-6">
        <div className="pointer-events-none absolute -left-16 -top-20 size-56 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary/12 text-primary shadow-soft">
              <Wallet className="size-6" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-primary">دفتر کل شرکت · {todayLabel}</p>
              <h1 className="font-display text-xl font-extrabold sm:text-2xl">حسابداری مالی</h1>
              <p className="mt-1 max-w-2xl text-[12px] leading-6 text-muted-foreground">
                این صفحه اول از همه حساب شرکت را نشان می‌دهد. فقط صدور فاکتور و ثبت قرارداد به
                انتخاب پروژه نیاز دارند و آن انتخاب هم داخل همان بخش انجام می‌شود.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Chip className="bg-card text-foreground shadow-soft">
              <Building2 className="size-3.5" /> {fa(projects.length)} پروژه
            </Chip>
            <Chip className="bg-card text-foreground shadow-soft">
              <Receipt className="size-3.5" /> {fa(txs.filter((t) => !t.voided_at).length)} سند
              معتبر
            </Chip>
            <Button
              variant="outline"
              size="sm"
              className="rounded-xl"
              onClick={() => exportCsv(txs, "ledger-all-projects.csv")}
            >
              <FileSpreadsheet /> اکسل همهٔ اسناد
            </Button>
          </div>
        </div>
        <div className="relative mt-4 flex flex-wrap gap-1.5">
          <Button
            size="sm"
            className="gap-1 rounded-xl"
            onClick={() => {
              setEditingId(null);
              setTab("ledger");
            }}
          >
            <Plus className="size-4" /> ثبت سند
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="gap-1 rounded-xl"
            onClick={() => setTab("invoices")}
          >
            <Receipt className="size-4" /> صدور فاکتور
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="gap-1 rounded-xl"
            onClick={() => setTab("contracts")}
          >
            <Landmark className="size-4" /> قرارداد و چک
          </Button>
          {seesInformal && (
            <Button
              size="sm"
              variant="outline"
              className="gap-1 rounded-xl"
              onClick={() => setTab("expenses")}
            >
              <Scale className="size-4" /> هزینهٔ شرکت
            </Button>
          )}
        </div>
      </section>

      {error && (
        <p
          role="alert"
          className="rounded-2xl border border-destructive/30 bg-destructive/8 p-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      {msg && (
        <p className="rounded-2xl border border-primary/25 bg-primary/8 p-3 text-sm">{msg}</p>
      )}

      {(cheques.length > 0 || companyExpenseCheques.length > 0) && (
        <div className="flex items-start gap-2 rounded-2xl border border-destructive/35 bg-destructive/8 p-3 text-[12.5px] text-destructive">
          <CalendarClock className="mt-0.5 size-4 shrink-0" />
          <div className="space-y-1">
            {cheques.length > 0 && (
              <p>
                {fa(cheques.length)} چک پروژه سررسیدشده یا تا ۷ روز آینده:{" "}
                {cheques
                  .slice(0, 4)
                  .map(
                    ({ tx, days }) =>
                      `${projectName(tx.project_id)} · ${formatPersianDate(tx.cheque_due_date!)} · ${fa(Number(tx.amount_rial))} ریال (${days < 0 ? `${fa(Math.abs(days))} روز گذشته` : `${fa(days)} روز مانده`})`,
                  )
                  .join("، ")}
                {cheques.length > 4 && ` و ${fa(cheques.length - 4)} چک دیگر`}
              </p>
            )}
            {companyExpenseCheques.length > 0 && (
              <p>
                {fa(companyExpenseCheques.length)} چک شرکت سررسیدشده یا تا ۷ روز آینده:{" "}
                {companyExpenseCheques
                  .slice(0, 4)
                  .map(
                    (item) =>
                      `${item.title} · ${formatPersianDate(item.due)} · ${fa(item.amount)} ریال (${item.days < 0 ? `${fa(Math.abs(item.days))} روز گذشته` : `${fa(item.days)} روز مانده`})`,
                  )
                  .join("، ")}
                {companyExpenseCheques.length > 4 &&
                  ` و ${fa(companyExpenseCheques.length - 4)} چک دیگر`}
              </p>
            )}
          </div>
        </div>
      )}

      <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-5">
        <Metric
          icon={<ArrowDownLeft className="size-4" />}
          label="جمع دریافتی شرکت"
          value={money(company.received)}
          tone="text-primary"
          hint="از همهٔ پروژه‌ها، بدون اسناد باطل"
        />
        <Metric
          icon={<ArrowUpRight className="size-4" />}
          label="پرداختی پروژه‌ها"
          value={money(company.paid)}
          tone="text-destructive"
          hint="مصالح، دستمزد، حمل و نصب"
          accent="bg-destructive/10 text-destructive"
        />
        {seesInformal && (
          <Metric
            icon={<Scale className="size-4" />}
            label="هزینه‌های جاری شرکت"
            value={money(companyExpenses)}
            hint="اجاره، حقوق، ارگان‌ها و دفتر"
            accent="bg-amber-500/12 text-amber-600"
          />
        )}
        <Metric
          icon={<LayoutDashboard className="size-4" />}
          label="ماندهٔ نقدی شرکت"
          value={money(companyBalance)}
          tone={companyBalance < 0 ? "text-destructive" : "text-foreground"}
          hint="دریافتی منهای همهٔ پرداخت‌ها"
        />
        <Metric
          icon={<FileSpreadsheet className="size-4" />}
          label="جمع قراردادها"
          value={money(contractAll)}
          hint={`${fa(projects.length)} پروژه · طلب: ${money(company.receivable)}`}
        />
      </div>

      <Tabs value={tab} onValueChange={setTab} dir="rtl" className="space-y-4">
        <TabsList className="h-auto w-full flex-wrap justify-start gap-1 rounded-2xl border border-border/60 bg-secondary/40 p-1.5">
          <TabsTrigger value="overview" className="rounded-xl">
            نمای کلی شرکت
          </TabsTrigger>
          <TabsTrigger value="ledger" className="rounded-xl">
            اسناد و دفتر کل
          </TabsTrigger>
          <TabsTrigger value="invoices" className="rounded-xl">
            صدور فاکتور
          </TabsTrigger>
          <TabsTrigger value="contracts" className="rounded-xl">
            قرارداد و چک صیادی
          </TabsTrigger>
          {seesInformal && (
            <>
              <TabsTrigger value="expenses" className="rounded-xl">
                هزینه‌های جاری
              </TabsTrigger>
              <TabsTrigger value="reports" className="rounded-xl">
                گزارش درآمد و مخارج
              </TabsTrigger>
            </>
          )}
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-3 lg:grid-cols-[1.5fr_1fr]">
            <Panel
              title="عملکرد مالی پروژه‌ها"
              subtitle="دریافتی، پرداختی و ماندهٔ هر پروژه جدا محاسبه می‌شود."
              className="min-w-0"
            >
              {loading ? (
                <p className="py-6 text-center text-xs text-muted-foreground">در حال بارگذاری…</p>
              ) : projectRows.length === 0 ? (
                <Empty>هنوز پروژه‌ای ثبت نشده است.</Empty>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-[12.5px]">
                    <thead className="text-[11px] text-muted-foreground">
                      <tr>
                        {["پروژه", "قرارداد", "دریافتی", "پرداختی", "مانده", "درصد دریافت"].map(
                          (h) => (
                            <th key={h} className="p-2 text-right font-semibold">
                              {h}
                            </th>
                          ),
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {projectRows.slice(0, 12).map((row) => {
                        const rowContract = contractOf(row.project.id);
                        const percent =
                          row.receivable == null || !rowContract
                            ? null
                            : Math.min(100, Math.round((row.received / Number(rowContract)) * 100));
                        return (
                          <tr
                            key={row.project.id}
                            className="border-t border-border/60 transition hover:bg-secondary/30"
                          >
                            <td className="p-2">
                              <p className="font-semibold">{row.project.name}</p>
                              <p className="text-[10.5px] text-muted-foreground">
                                {row.project.customer_name || "بدون کارفرما"} · {fa(row.docs)} سند
                              </p>
                            </td>
                            <td className="p-2 tabular-nums">{money(rowContract)}</td>
                            <td className="p-2 tabular-nums text-primary">{money(row.received)}</td>
                            <td className="p-2 tabular-nums text-destructive">{money(row.paid)}</td>
                            <td className="p-2 tabular-nums">{money(row.receivable)}</td>
                            <td className="p-2">
                              {percent == null ? (
                                <span className="text-muted-foreground">—</span>
                              ) : (
                                <span className="flex items-center gap-2">
                                  <span className="h-1.5 w-16 overflow-hidden rounded-full bg-secondary">
                                    <span
                                      className="block h-full rounded-full bg-primary"
                                      style={{ width: `${percent}%` }}
                                    />
                                  </span>
                                  <span className="tabular-nums text-[11px]">{fa(percent)}٪</span>
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>

            <div className="space-y-3">
              <Panel
                title="ترکیب پرداختی‌های شرکت"
                subtitle="بر اساس دستهٔ اسناد پرداختی پروژه‌ها."
              >
                {spendingByCategory.length === 0 ? (
                  <Empty>پرداختی ثبت نشده است.</Empty>
                ) : (
                  <ul className="space-y-2">
                    {spendingByCategory.map((item) => {
                      const percent = spendingTotal
                        ? Math.round((item.value / spendingTotal) * 100)
                        : 0;
                      return (
                        <li key={item.key}>
                          <div className="flex items-center justify-between gap-2 text-[12px]">
                            <span className="font-semibold">{item.label}</span>
                            <span className="tabular-nums text-muted-foreground">
                              {money(item.value)}
                            </span>
                          </div>
                          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-secondary">
                            <div
                              className="h-full rounded-full bg-primary/70"
                              style={{ width: `${percent}%` }}
                            />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Panel>

              {seesInformal && (
                <Panel
                  title="هزینه‌های جاری شرکت"
                  subtitle="اجاره، حقوق، ارگان‌ها و هزینه‌های دفتر."
                  actions={
                    <Button
                      size="sm"
                      variant="ghost"
                      className="rounded-xl"
                      onClick={() => setTab("expenses")}
                    >
                      جزئیات
                    </Button>
                  }
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] text-muted-foreground">جمع ثبت‌شده</p>
                      <p className="mt-1 font-display text-xl font-extrabold tabular-nums">
                        {money(companyExpenses)}
                      </p>
                    </div>
                    <span className="grid size-10 place-items-center rounded-xl bg-amber-500/12 text-amber-600">
                      <Scale className="size-5" />
                    </span>
                  </div>
                  <p className="mt-2 text-[11px] leading-5 text-muted-foreground">
                    هزینه‌های جاری به پروژه‌ها نسبت داده نمی‌شوند و فقط در ماندهٔ شرکت حساب می‌شوند.
                  </p>
                </Panel>
              )}
            </div>
          </div>

          <Panel
            title="آخرین اسناد شرکت"
            subtitle="جدیدترین دریافتی‌ها و پرداختی‌های همهٔ پروژه‌ها."
            actions={
              <Button
                size="sm"
                variant="ghost"
                className="rounded-xl"
                onClick={() => setTab("ledger")}
              >
                دفتر کل
              </Button>
            }
          >
            {recent.length === 0 ? (
              <Empty>سندی ثبت نشده است.</Empty>
            ) : (
              <ul className="divide-y divide-border/60">
                {recent.map((t) => (
                  <li
                    key={t.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2 text-[12.5px]"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className={`grid size-8 shrink-0 place-items-center rounded-xl ${t.direction === "in" ? "bg-primary/10 text-primary" : "bg-destructive/10 text-destructive"}`}
                      >
                        {t.direction === "in" ? (
                          <ArrowDownLeft className="size-4" />
                        ) : (
                          <ArrowUpRight className="size-4" />
                        )}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">
                          {t.description || methods[t.method as keyof typeof methods]}
                        </span>
                        <span className="block text-[10.5px] text-muted-foreground">
                          {projectName(t.project_id)} · {formatPersianDate(t.tx_date)} ·{" "}
                          {t.is_official ? "رسمی" : "غیررسمی"}
                        </span>
                      </span>
                    </span>
                    <span
                      className={`tabular-nums font-semibold ${t.direction === "in" ? "text-primary" : "text-destructive"}`}
                    >
                      {fa(Number(t.amount_rial))} ریال
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </TabsContent>

        <TabsContent value="ledger" className="space-y-4">
          <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-5">
            <Stat
              label={activeProject ? "مبلغ قرارداد پروژه" : "جمع قراردادها"}
              value={money(contract)}
            />
            <Stat label="جمع دریافتی" value={money(summary.received)} tone="text-primary" />
            <Stat label="جمع پرداختی" value={money(summary.paid)} tone="text-destructive" />
            <Stat label="مانده طلب" value={money(summary.receivable)} />
            <Stat
              label="سود/زیان تقریبی"
              value={money(summary.profit)}
              tone={summary.profit < 0 ? "text-destructive" : "text-primary"}
            />
          </div>

          <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-border/70 bg-card/90 p-3 shadow-soft">
            <div className="min-w-56 flex-1">
              <p className="mb-1 text-[11px] font-semibold text-muted-foreground">
                فیلتر پروژه (اختیاری)
              </p>
              <SelectInput
                value={projectFilter}
                onChange={setProjectFilter}
                options={projectOptions}
                ariaLabel="فیلتر پروژهٔ دفتر کل"
              />
            </div>
            {activeProject ? (
              <div className="flex flex-wrap gap-2 pb-1 text-[11px]">
                <Chip className="bg-secondary text-secondary-foreground">
                  {activeProject.customer_name || "بدون کارفرما"}
                </Chip>
                <Chip className="bg-muted text-muted-foreground">
                  قرارداد: {money(contractOf(activeProject.id))}
                </Chip>
              </div>
            ) : (
              <p className="pb-2 text-[11px] text-muted-foreground">
                بدون فیلتر، اسناد همهٔ پروژه‌ها کنار هم دیده می‌شوند.
              </p>
            )}
            <Button
              variant="outline"
              size="sm"
              className="rounded-xl"
              onClick={() => exportCsv(shown, "ledger-project.csv")}
            >
              <FileSpreadsheet /> اکسل {activeProject ? "این پروژه" : "همهٔ پروژه‌ها"}
            </Button>
            <div className="flex gap-1 pb-0.5">
              {(["all", "official", "informal"] as const)
                .filter((f) => seesInformal || f !== "informal")
                .map((f) => (
                  <Button
                    key={f}
                    size="sm"
                    variant={filter === f ? "default" : "outline"}
                    className="rounded-xl"
                    onClick={() => setFilter(f)}
                  >
                    {{ all: "همه", official: "رسمی", informal: "غیررسمی" }[f]}
                  </Button>
                ))}
            </div>
            <p className="pb-2 text-[11px] text-muted-foreground">{fa(shown.length)} سند</p>
          </div>

          <Panel
            title={editingId ? "ویرایش سند" : "ثبت سند جدید"}
            subtitle="هر سند به یک پروژه ثبت می‌شود و در دفتر کل شرکت هم دیده می‌شود."
            actions={
              editingId ? (
                <Button size="sm" variant="ghost" className="rounded-xl" onClick={cancelEdit}>
                  لغو ویرایش
                </Button>
              ) : undefined
            }
          >
            <form onSubmit={submit} className="grid gap-2 md:grid-cols-4">
              <select
                aria-label="پروژهٔ سند"
                className={sel}
                value={form.projectId}
                onChange={(e) => set("projectId", e.target.value)}
              >
                <option value="">پروژهٔ سند…</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {p.customer_name}
                  </option>
                ))}
              </select>
              <Input
                value={form.date}
                onChange={(e) => set("date", e.target.value)}
                placeholder="تاریخ ۱۴۰۵/۰۸/۲۲"
              />
              <select
                className={sel}
                value={form.direction}
                onChange={(e) => set("direction", e.target.value as "in" | "out")}
              >
                <option value="in">دریافتی</option>
                <option value="out">پرداختی</option>
              </select>
              {seesInformal && (
                <select
                  className={sel}
                  value={form.official ? "1" : "0"}
                  onChange={(e) => set("official", e.target.value === "1")}
                >
                  <option value="1">رسمی (با فاکتور)</option>
                  <option value="0">غیررسمی</option>
                </select>
              )}
              <MoneyInput
                value={form.amount}
                onChange={(value) => set("amount", value)}
                placeholder="مبلغ (ریال)"
              />
              <select
                className={sel}
                value={form.method}
                onChange={(e) => set("method", e.target.value as keyof typeof methods)}
              >
                {Object.entries(methods).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <Input
                value={form.ref}
                onChange={(e) => set("ref", e.target.value)}
                placeholder="شماره پیگیری / چک"
              />
              {form.method === "cheque" && (
                <Input
                  value={form.due}
                  onChange={(e) => set("due", e.target.value)}
                  placeholder="سررسید چک ۱۴۰۵/۰۹/۰۱"
                />
              )}
              <Input
                value={form.party}
                onChange={(e) => set("party", e.target.value)}
                placeholder="طرف حساب"
              />
              <select
                className={sel}
                value={form.partyType}
                onChange={(e) => set("partyType", e.target.value as keyof typeof parties)}
              >
                {Object.entries(parties).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <select
                className={sel}
                value={form.category}
                onChange={(e) => set("category", e.target.value as keyof typeof categories)}
              >
                {Object.entries(categories).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <Input
                className="md:col-span-2"
                value={form.desc}
                onChange={(e) => set("desc", e.target.value)}
                placeholder="توضیح"
              />
              <div className="md:col-span-2">
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-primary/40 bg-primary/5 px-3 py-2 text-sm font-semibold text-primary transition hover:border-primary hover:bg-primary/10">
                  <Paperclip className="size-4" aria-hidden />
                  انتخاب پیوست رسید/فاکتور (عکس یا PDF)
                  <input
                    type="file"
                    multiple
                    accept="image/*,application/pdf"
                    className="hidden"
                    onChange={(e) => setFiles(Array.from(e.target.files ?? []).slice(0, 5))}
                  />
                </label>
                {keepPaths.length > 0 && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {fa(keepPaths.length)} پیوست فعلی نگه داشته می‌شود.
                  </p>
                )}
                {files.length > 0 && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {files.map((f) => f.name).join("، ")}
                  </p>
                )}
              </div>
              <Button type="submit" className="rounded-xl" disabled={busy}>
                {busy ? "در حال ذخیره…" : editingId ? "ذخیرهٔ ویرایش" : "ثبت سند"}
              </Button>
            </form>
          </Panel>

          <div className="overflow-x-auto rounded-2xl border border-border/70 bg-card shadow-soft">
            <table className="w-full text-sm">
              <thead className="bg-secondary/50 text-xs">
                <tr>
                  {[
                    "تاریخ",
                    "پروژه",
                    "نوع",
                    "ماهیت",
                    "مبلغ (ریال)",
                    "روش",
                    "طرف حساب",
                    "دسته",
                    "توضیح",
                    "عملیات",
                  ].map((h) => (
                    <th key={h} className="p-2 text-right">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.length === 0 && (
                  <tr>
                    <td colSpan={10} className="p-4 text-center text-muted-foreground">
                      سندی ثبت نشده است.
                    </td>
                  </tr>
                )}
                {shown.map((t) => (
                  <tr
                    key={t.id}
                    className={`border-t border-border/60 transition hover:bg-secondary/30 ${t.voided_at ? "opacity-50 line-through" : ""}`}
                  >
                    <td className="p-2 whitespace-nowrap">{formatPersianDate(t.tx_date)}</td>
                    <td className="p-2">{projectName(t.project_id)}</td>
                    <td
                      className={`p-2 ${t.direction === "in" ? "text-primary" : "text-destructive"}`}
                    >
                      {t.direction === "in" ? "دریافتی" : "پرداختی"}
                    </td>
                    <td className="p-2">{t.is_official ? "رسمی" : "غیررسمی"}</td>
                    <td className="p-2 font-semibold tabular-nums">{fa(Number(t.amount_rial))}</td>
                    <td className="p-2">
                      {methods[t.method as keyof typeof methods]}
                      {t.reference_no && ` · ${t.reference_no}`}
                      {t.cheque_due_date && ` · سررسید ${formatPersianDate(t.cheque_due_date)}`}
                    </td>
                    <td className="p-2">{t.counterparty}</td>
                    <td className="p-2">{categories[t.category as keyof typeof categories]}</td>
                    <td className="p-2">
                      {t.voided_at ? `ابطال: ${t.void_reason}` : t.description}
                      {t.attachment_paths.map((p: string, i: number) => (
                        <button
                          key={p}
                          type="button"
                          className="mr-1 text-xs text-primary underline"
                          onClick={() => void openAttachment(p)}
                        >
                          پیوست {fa(i + 1)}
                        </button>
                      ))}
                    </td>
                    <td className="p-2 whitespace-nowrap">
                      {canEdit && t.voided_at ? (
                        <span className="text-[11px] text-muted-foreground">ابطال‌شده</span>
                      ) : (
                        canEdit && (
                          <span className="flex flex-wrap gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              className="rounded-lg"
                              onClick={() => startEdit(t)}
                            >
                              ویرایش
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="rounded-lg text-destructive"
                              onClick={() => void removeTx(t)}
                            >
                              حذف
                            </Button>
                            {isAdmin && (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="rounded-lg text-destructive"
                                onClick={() => void voidTx(t)}
                              >
                                ابطال
                              </Button>
                            )}
                          </span>
                        )
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TabsContent>

        <TabsContent value="invoices" className="space-y-4">
          {projectPicker("invoices")}
          {docProject ? (
            <InvoiceModule role={role} projects={projects} projectId={docProject.id} />
          ) : (
            <Panel title="صدور فاکتور" subtitle="فاکتور همیشه برای یک پروژه صادر می‌شود.">
              <Empty>پروژهٔ فاکتور را از کادر بالا انتخاب کنید تا فرم باز شود.</Empty>
            </Panel>
          )}
        </TabsContent>

        <TabsContent value="contracts" className="space-y-4">
          {projectPicker("contracts")}
          {docProject ? (
            <FinancialModules projectId={docProject.id} />
          ) : (
            <Panel title="قراردادها و چک‌های صیادی" subtitle="هر قرارداد به یک پروژه بسته می‌شود.">
              <Empty>
                پروژهٔ قرارداد را از کادر بالا انتخاب کنید تا قراردادهای آن نمایش داده شود.
              </Empty>
            </Panel>
          )}
        </TabsContent>

        {seesInformal && (
          <>
            <TabsContent value="expenses">
              <CompanyExpensesModule role={role} />
            </TabsContent>
            <TabsContent value="reports">
              <FinancialReportsModule role={role} />
            </TabsContent>
          </>
        )}
      </Tabs>
    </div>
  );
}
