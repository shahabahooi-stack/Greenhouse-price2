import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { uploadViaServer, fileUrlViaServer, fileExt, isAllowedUpload } from "@/lib/storage-proxy";
import type { Database } from "@/integrations/supabase/types";
import type { AppRole } from "@/integrations/supabase/roles";
import { formatPersianDate, normalizeDateDigits, parsePersianDate, todayPersianDate } from "@/lib/erp-operations";
import { FinancialModules } from "@/components/portal/FinancialModules";

type Project = Database["public"]["Tables"]["projects"]["Row"];
type Tx = Database["public"]["Tables"]["project_transactions"]["Row"];

const methods = { cash: "نقد", card: "کارت", transfer: "حواله", cheque: "چک" } as const;
const categories = { materials: "مصالح", labor: "دستمزد", transport: "حمل", install: "نصب", other: "سایر" } as const;
const parties = { customer: "مشتری", supplier: "تأمین‌کننده", other: "سایر" } as const;

const fa = (n: number) => new Intl.NumberFormat("fa-IR").format(n);
const sel = "h-10 rounded-md border border-input bg-background px-2 text-sm";

export function ledgerSummary(txs: Tx[], contract: number | null) {
  const live = txs.filter((t) => !t.voided_at);
  const sum = (d: "in" | "out") => live.filter((t) => t.direction === d).reduce((s, t) => s + Number(t.amount_rial), 0);
  const received = sum("in");
  const paid = sum("out");
  return { received, paid, receivable: contract == null ? null : contract - received, profit: (contract ?? received) - paid };
}

export function ProjectLedgerModule({ role }: { role: AppRole }) {
  const isAdmin = role === "admin";
  const seesInformal = isAdmin || role === "accountant";
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectId, setProjectId] = useState("");
  const [txs, setTxs] = useState<Tx[]>([]);
  const [contract, setContract] = useState<number | null>(null);
  const [filter, setFilter] = useState<"all" | "official" | "informal">("all");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [form, setForm] = useState({
    date: todayPersianDate(), direction: "in" as "in" | "out", official: true, amount: "",
    method: "transfer" as keyof typeof methods, ref: "", due: "", party: "", partyType: "customer" as keyof typeof parties,
    category: "other" as keyof typeof categories, desc: "",
  });

  useEffect(() => {
    void supabase.from("projects").select("*").order("updated_at", { ascending: false }).then(({ data, error: e }) => {
      if (e) return setError("پروژه‌ها بارگیری نشدند.");
      setProjects(data ?? []);
      setProjectId((c) => c || data?.[0]?.id || "");
    });
  }, []);

  const load = useCallback(async () => {
    if (!projectId) return;
    const [t, c] = await Promise.all([
      supabase.from("project_transactions").select("*").eq("project_id", projectId).order("tx_date", { ascending: false }),
      supabase.from("project_contracts").select("total_amount").eq("project_id", projectId).neq("status", "cancelled").order("created_at", { ascending: false }).limit(1),
    ]);
    if (t.error) return setError("تراکنش‌ها بارگیری نشدند.");
    setTxs(t.data ?? []);
    setContract(c.data?.[0] ? Number(c.data[0].total_amount) : null);
  }, [projectId]);
  useEffect(() => { void load(); }, [load]);

  const shown = txs.filter((t) => filter === "all" || (filter === "official") === t.is_official);
  const summary = useMemo(() => ledgerSummary(shown, contract), [shown, contract]);
  const soonCheques = txs.filter((t) => {
    if (t.voided_at || t.method !== "cheque" || !t.cheque_due_date) return false;
    const days = (new Date(t.cheque_due_date).getTime() - Date.now()) / 864e5;
    return days <= 7;
  });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(""); setMsg("");
    const date = parsePersianDate(form.date);
    const amount = Number(normalizeDateDigits(form.amount).replace(/[^\d]/g, ""));
    const due = form.method === "cheque" ? parsePersianDate(form.due) : null;
    if (!projectId || !date || !amount) return setError("پروژه، تاریخ شمسی معتبر و مبلغ را وارد کنید.");
    if (form.method === "cheque" && !due) return setError("سررسید چک را به تاریخ شمسی وارد کنید.");
    const bad = files.find((f) => !isAllowedUpload(f, true));
    if (bad) return setError("پیوست باید عکس یا PDF و حداکثر ۱۰ مگابایت باشد.");
    setBusy(true);
    const paths: string[] = [];
    for (const f of files) {
      const path = `${projectId}/${crypto.randomUUID()}.${fileExt(f)}`;
      const ok = await uploadViaServer("finance-docs", path, f);
      if (!ok) { setBusy(false); return setError("بارگذاری پیوست انجام نشد؛ اینترنت را بررسی و دوباره تلاش کنید."); }
      paths.push(path);
    }
    const { error: e2 } = await supabase.from("project_transactions").insert({
      project_id: projectId, tx_date: date, direction: form.direction, is_official: seesInformal ? form.official : true, attachment_paths: paths,
      amount_rial: amount, method: form.method, reference_no: form.ref.trim(), cheque_due_date: due,
      counterparty: form.party.trim(), counterparty_type: form.partyType, category: form.category, description: form.desc.trim(),
    });
    setBusy(false);
    if (e2) return setError("ثبت سند انجام نشد؛ دسترسی را بررسی کنید.");
    setFiles([]);
    setForm((f) => ({ ...f, amount: "", ref: "", due: "", desc: "" }));
    setMsg("سند ثبت شد.");
    void load();
  }

  async function voidTx(t: Tx) {
    const reason = window.prompt("دلیل ابطال سند:");
    if (!reason?.trim()) return;
    const { error: e2 } = await supabase.from("project_transactions").update({ voided_at: new Date().toISOString(), void_reason: reason.trim() }).eq("id", t.id);
    if (e2) setError("ابطال انجام نشد."); else void load();
  }

  function exportCsv(rows: Tx[], name: string) {
    const head = ["تاریخ", "پروژه", "نوع", "ماهیت", "مبلغ ریال", "روش", "پیگیری/چک", "سررسید", "طرف حساب", "دسته", "توضیح", "وضعیت"];
    const pname = (id: string) => projects.find((p) => p.id === id)?.name ?? "";
    const lines = rows.map((t) => [formatPersianDate(t.tx_date), pname(t.project_id), t.direction === "in" ? "دریافتی" : "پرداختی",
      t.is_official ? "رسمی" : "غیررسمی", t.amount_rial, methods[t.method as keyof typeof methods], t.reference_no,
      t.cheque_due_date ? formatPersianDate(t.cheque_due_date) : "", t.counterparty, categories[t.category as keyof typeof categories],
      t.description, t.voided_at ? `ابطال: ${t.void_reason}` : "معتبر"].map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","));
    const blob = new Blob(["\uFEFF" + [head.join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  }
  const [preview, setPreview] = useState<{ url: string; pdf: boolean } | null>(null);
  async function openAttachment(path: string) {
    const url = await fileUrlViaServer("finance-docs", path);
    if (!url) return setError("پیوست باز نشد.");
    setPreview({ url, pdf: path.toLowerCase().endsWith(".pdf") });
  }

  async function exportAll() {
    const { data } = await supabase.from("project_transactions").select("*").order("tx_date");
    exportCsv(data ?? [], "ledger-all-projects.csv");
  }

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));
  const card = (label: string, v: number | null, tone = "") => (
    <div className="rounded-xl border bg-card p-3"><p className="text-xs text-muted-foreground">{label}</p>
      <p className={`mt-1 text-lg font-bold ${tone}`}>{v == null ? "—" : `${fa(v)} ریال`}</p></div>
  );

  return (
    <div className="space-y-4" dir="rtl">
      {preview && (
        <div className="fixed inset-0 z-50 flex flex-col bg-background/95 p-3" onClick={() => setPreview(null)}>
          <div className="mb-2 flex gap-3"><button type="button" className="rounded border px-3 py-1 text-sm">بستن</button>
            <a href={preview.url} download onClick={(e) => e.stopPropagation()} className="rounded border px-3 py-1 text-sm">دانلود</a></div>
          {preview.pdf ? <iframe title="پیوست" src={preview.url} className="flex-1 rounded border bg-card" />
            : <img src={preview.url} alt="پیوست" className="mx-auto max-h-full max-w-full object-contain" />}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-xl font-bold">مالی و حسابداری شرکت</h1>
        <select className={sel} value={projectId} onChange={(e) => setProjectId(e.target.value)}>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name} — {p.customer_name}</option>)}
        </select>
      </div>
      <Tabs defaultValue="ledger" dir="rtl" className="space-y-4">
        <TabsList className="h-auto flex-wrap justify-start">
          <TabsTrigger value="ledger">اسناد و دفتر کل مالی</TabsTrigger>
          <TabsTrigger value="contracts">قراردادها و چک‌های صیادی</TabsTrigger>
        </TabsList>
        <TabsContent value="ledger" className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => exportCsv(shown, "ledger-project.csv")}>اکسل این پروژه</Button>
            <Button variant="outline" size="sm" onClick={() => void exportAll()}>اکسل همه پروژه‌ها</Button>
          </div>
          {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
          {msg && <p className="rounded-lg border bg-secondary/50 p-3 text-sm">{msg}</p>}
          {soonCheques.length > 0 && <p className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm">
            ⚠ {fa(soonCheques.length)} چک سررسید شده یا تا ۷ روز آینده: {soonCheques.map((t) => `${formatPersianDate(t.cheque_due_date!)} (${fa(Number(t.amount_rial))})`).join("، ")}</p>}

          <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
        {card("مبلغ قرارداد/پیش‌فاکتور", contract)}
        {card("جمع دریافتی", summary.received, "text-primary")}
        {card("جمع پرداختی", summary.paid, "text-destructive")}
        {card("مانده طلب", summary.receivable)}
        {card("سود/زیان تقریبی", summary.profit, summary.profit < 0 ? "text-destructive" : "text-primary")}
      </div>

      <form onSubmit={submit} className="grid gap-2 rounded-xl border bg-card p-3 md:grid-cols-4">
        <Input value={form.date} onChange={(e) => set("date", e.target.value)} placeholder="تاریخ ۱۴۰۵/۰۸/۲۲" />
        <select className={sel} value={form.direction} onChange={(e) => set("direction", e.target.value as "in" | "out")}>
          <option value="in">دریافتی</option><option value="out">پرداختی</option></select>
        {seesInformal && <select className={sel} value={form.official ? "1" : "0"} onChange={(e) => set("official", e.target.value === "1")}>
          <option value="1">رسمی (با فاکتور)</option><option value="0">غیررسمی</option></select>}
        <Input inputMode="numeric" value={form.amount} onChange={(e) => set("amount", e.target.value)} placeholder="مبلغ (ریال)" />
        <select className={sel} value={form.method} onChange={(e) => set("method", e.target.value as keyof typeof methods)}>
          {Object.entries(methods).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <Input value={form.ref} onChange={(e) => set("ref", e.target.value)} placeholder="شماره پیگیری / چک" />
        {form.method === "cheque" && <Input value={form.due} onChange={(e) => set("due", e.target.value)} placeholder="سررسید چک ۱۴۰۵/۰۹/۰۱" />}
        <Input value={form.party} onChange={(e) => set("party", e.target.value)} placeholder="طرف حساب" />
        <select className={sel} value={form.partyType} onChange={(e) => set("partyType", e.target.value as keyof typeof parties)}>
          {Object.entries(parties).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <select className={sel} value={form.category} onChange={(e) => set("category", e.target.value as keyof typeof categories)}>
          {Object.entries(categories).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <Input className="md:col-span-2" value={form.desc} onChange={(e) => set("desc", e.target.value)} placeholder="توضیح" />
        <label className="flex items-center gap-2 text-xs text-muted-foreground md:col-span-2">پیوست رسید/فاکتور (عکس یا PDF):
          <input type="file" multiple accept="image/*,application/pdf" onChange={(e) => setFiles(Array.from(e.target.files ?? []).slice(0, 5))} /></label>
        <Button type="submit" disabled={busy}>{busy ? "در حال ثبت…" : "ثبت سند"}</Button>
      </form>

      <div className="flex gap-1">
        {(["all", "official", "informal"] as const).filter((f) => seesInformal || f !== "informal").map((f) => (
          <Button key={f} size="sm" variant={filter === f ? "default" : "outline"} onClick={() => setFilter(f)}>
            {{ all: "همه", official: "رسمی", informal: "غیررسمی" }[f]}</Button>))}
      </div>
      <div className="overflow-x-auto rounded-xl border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-secondary/50 text-xs"><tr>{["تاریخ", "نوع", "ماهیت", "مبلغ (ریال)", "روش", "طرف حساب", "دسته", "توضیح", ""].map((h) => <th key={h} className="p-2 text-right">{h}</th>)}</tr></thead>
          <tbody>
            {shown.length === 0 && <tr><td colSpan={9} className="p-4 text-center text-muted-foreground">سندی ثبت نشده است.</td></tr>}
            {shown.map((t) => (
              <tr key={t.id} className={`border-t ${t.voided_at ? "opacity-50 line-through" : ""}`}>
                <td className="p-2">{formatPersianDate(t.tx_date)}</td>
                <td className={`p-2 ${t.direction === "in" ? "text-primary" : "text-destructive"}`}>{t.direction === "in" ? "دریافتی" : "پرداختی"}</td>
                <td className="p-2">{t.is_official ? "رسمی" : "غیررسمی"}</td>
                <td className="p-2 font-semibold">{fa(Number(t.amount_rial))}</td>
                <td className="p-2">{methods[t.method as keyof typeof methods]}{t.reference_no && ` · ${t.reference_no}`}{t.cheque_due_date && ` · سررسید ${formatPersianDate(t.cheque_due_date)}`}</td>
                <td className="p-2">{t.counterparty}</td>
                <td className="p-2">{categories[t.category as keyof typeof categories]}</td>
                <td className="p-2">{t.voided_at ? `ابطال: ${t.void_reason}` : t.description}
                  {t.attachment_paths.map((p, i) => <button key={p} type="button" className="mr-1 text-xs text-primary underline" onClick={() => void openAttachment(p)}>پیوست {fa(i + 1)}</button>)}</td>
                <td className="p-2">{isAdmin && !t.voided_at && <Button size="sm" variant="ghost" onClick={() => void voidTx(t)}>ابطال</Button>}</td>
              </tr>))}
          </tbody>
        </table>
      </div>
        </TabsContent>
        <TabsContent value="contracts">
          <FinancialModules projectId={projectId} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
