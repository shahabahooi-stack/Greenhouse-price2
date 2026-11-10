import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Banknote, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { formatPersianDate, normalizeDateDigits, parsePersianDate } from "@/lib/erp-operations";

type Project = Database["public"]["Tables"]["projects"]["Row"];
type Contract = Database["public"]["Tables"]["project_contracts"]["Row"];
type Milestone = Database["public"]["Tables"]["payment_milestones"]["Row"];

const initialParts = [
  { title: "پیش‌پرداخت", percentage: "50", dueDate: "" },
  { title: "اتمام اسکلت", percentage: "30", dueDate: "" },
  { title: "اتمام پوشش", percentage: "15", dueDate: "" },
  { title: "تحویل نهایی", percentage: "5", dueDate: "" },
];

function fa(value: number, digits = 0) {
  return new Intl.NumberFormat("fa-IR", { maximumFractionDigits: digits }).format(value);
}

function Notice({ children, error = false }: { children: string; error?: boolean }) {
  return (
    <p
      role={error ? "alert" : "status"}
      className={`rounded-lg border p-3 text-sm leading-6 ${
        error
          ? "border-destructive/30 bg-destructive/5 text-destructive"
          : "border-border bg-secondary/50 text-muted-foreground"
      }`}
    >
      {children}
    </p>
  );
}

export function FinancialModules() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [projectId, setProjectId] = useState("");
  const [contractTotal, setContractTotal] = useState("");
  const [proformaNumber, setProformaNumber] = useState("");
  const [contractNotes, setContractNotes] = useState("");
  const [parts, setParts] = useState(initialParts);
  const [checkContractId, setCheckContractId] = useState("");
  const [checkTitle, setCheckTitle] = useState("");
  const [checkAmount, setCheckAmount] = useState("");
  const [checkDueDate, setCheckDueDate] = useState("");
  const [sayadNumber, setSayadNumber] = useState("");
  const [checkNumber, setCheckNumber] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const [projectResult, contractResult] = await Promise.all([
      supabase.from("projects").select("*").order("updated_at", { ascending: false }),
      supabase.from("project_contracts").select("*").order("created_at", { ascending: false }),
    ]);
    if (projectResult.error || contractResult.error) {
      console.error(
        "Unable to load contracts and projects.",
        projectResult.error ?? contractResult.error,
      );
      setError("قراردادها بارگیری نشدند؛ migration مالی و سطح دسترسی را بررسی کنید.");
      setLoading(false);
      return;
    }
    const nextProjects = projectResult.data ?? [];
    const nextContracts = contractResult.data ?? [];
    setProjects(nextProjects);
    setContracts(nextContracts);
    setProjectId((current) => current || nextProjects[0]?.id || "");
    setCheckContractId((current) =>
      nextContracts.some((contract) => contract.id === current)
        ? current
        : (nextContracts[0]?.id ?? ""),
    );
    if (nextContracts.length === 0) {
      setMilestones([]);
    } else {
      const { data, error: milestonesError } = await supabase
        .from("payment_milestones")
        .select("*")
        .in(
          "contract_id",
          nextContracts.map((contract) => contract.id),
        )
        .order("due_date", { ascending: true });
      if (milestonesError) {
        console.error("Unable to load contract milestones.", milestonesError);
        setError("اقساط و چک‌ها بارگیری نشدند.");
      } else {
        setMilestones(data ?? []);
      }
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function createContract(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    const total = Number(normalizeDateDigits(contractTotal));
    const percentages = parts.map((part) => Number(normalizeDateDigits(part.percentage)));
    if (!projectId || !Number.isFinite(total) || total <= 0) {
      setError("پروژه و مبلغ معتبر قرارداد را انتخاب کنید.");
      return;
    }
    if (
      percentages.some((value) => !Number.isFinite(value) || value < 0 || value > 100) ||
      Math.abs(percentages.reduce((sum, value) => sum + value, 0) - 100) > 0.001
    ) {
      setError("درصد مراحل باید معتبر باشد و جمع آن دقیقاً ۱۰۰٪ شود.");
      return;
    }
    const parsedParts = parts.map((part, index) => {
      const dueDate = part.dueDate.trim() ? parsePersianDate(part.dueDate) : null;
      return { ...part, percentage: percentages[index] ?? 0, dueDate };
    });
    if (parsedParts.some((part, index) => parts[index]?.dueDate.trim() && !part.dueDate)) {
      setError("تاریخ شمسی یکی از مراحل معتبر نیست؛ قالب درست مانند ۱۴۰۵/۰۸/۲۰ است.");
      return;
    }
    setBusy(true);
    const { data: contract, error: contractError } = await supabase
      .from("project_contracts")
      .insert({
        project_id: projectId,
        proforma_number: proformaNumber.trim(),
        total_amount: Math.round(total),
        notes: contractNotes.trim(),
      })
      .select("*")
      .single();
    if (contractError || !contract) {
      console.error("Unable to create a project contract.", contractError);
      setError("ثبت قرارداد انجام نشد؛ اتصال و مجوزهای مالی را بررسی کنید.");
      setBusy(false);
      return;
    }
    let remaining = Math.round(total);
    const rows = parsedParts.map((part, index) => {
      const amount =
        index === parsedParts.length - 1 ? remaining : Math.round((total * part.percentage) / 100);
      remaining -= amount;
      return {
        contract_id: contract.id,
        title: part.title.trim(),
        amount,
        percentage: part.percentage,
        due_date: part.dueDate,
      };
    });
    const { error: milestoneError } = await supabase.from("payment_milestones").insert(rows);
    if (milestoneError) {
      console.error("Unable to create contract payment milestones.", milestoneError);
      const { error: rollbackError } = await supabase
        .from("project_contracts")
        .delete()
        .eq("id", contract.id);
      if (rollbackError)
        console.error("Unable to roll back the incomplete contract.", rollbackError);
      setError(
        rollbackError
          ? "قرارداد ثبت شد اما اقساط ناقص ماندند و حذف خودکار آن هم انجام نشد؛ مدیر باید بررسی کند."
          : "ثبت اقساط انجام نشد؛ قرارداد ناقص حذف شد، دوباره تلاش کنید.",
      );
    } else {
      setContractTotal("");
      setProformaNumber("");
      setContractNotes("");
      setParts(initialParts);
      setMessage("قرارداد و مراحل پرداخت ثبت شدند.");
      await load();
    }
    setBusy(false);
  }

  async function addCheck(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    const amount = Number(normalizeDateDigits(checkAmount));
    const dueDate = parsePersianDate(checkDueDate);
    const sayad = normalizeDateDigits(sayadNumber).replace(/\s/g, "");
    if (!checkContractId || !checkTitle.trim() || !Number.isFinite(amount) || amount <= 0) {
      setError("قرارداد، شرح چک و مبلغ معتبر را وارد کنید.");
      return;
    }
    if (!dueDate) {
      setError("تاریخ سررسید شمسی معتبر نیست؛ قالب درست مانند ۱۴۰۵/۰۸/۲۰ است.");
      return;
    }
    if (sayad && !/^\d{16}$/.test(sayad)) {
      setError("شناسهٔ صیادی باید ۱۶ رقم باشد.");
      return;
    }
    setBusy(true);
    const { error: insertError } = await supabase.from("payment_milestones").insert({
      contract_id: checkContractId,
      title: checkTitle.trim(),
      amount: Math.round(amount),
      due_date: dueDate,
      sayad_number: sayad || null,
      check_number: checkNumber.trim(),
      percentage: null,
    });
    if (insertError) {
      console.error("Unable to record a customer check.", insertError);
      setError("ثبت چک انجام نشد؛ شماره صیادی و دسترسی قرارداد را بررسی کنید.");
    } else {
      setCheckTitle("");
      setCheckAmount("");
      setCheckDueDate("");
      setSayadNumber("");
      setCheckNumber("");
      setMessage("چک ثبت شد.");
      await load();
    }
    setBusy(false);
  }

  async function changeStatus(milestone: Milestone, status: Milestone["status"]) {
    setError("");
    const { error: updateError } = await supabase
      .from("payment_milestones")
      .update({
        status,
        paid_at:
          status === "paid" ? (milestone.paid_at ?? new Date().toISOString().slice(0, 10)) : null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", milestone.id);
    if (updateError) {
      console.error("Unable to update a payment status.", updateError);
      setError("تغییر وضعیت پرداخت ذخیره نشد.");
    } else {
      await load();
    }
  }

  if (loading) {
    return (
      <p className="p-8 text-center text-sm text-muted-foreground">در حال بارگیری قراردادها…</p>
    );
  }

  return (
    <div>
      <header className="mb-6 space-y-1">
        <p className="text-xs font-semibold text-primary">امور مالی و قرارداد</p>
        <h1 className="font-display text-2xl font-extrabold">قراردادها، اقساط و چک‌ها</h1>
        <p className="text-sm text-muted-foreground">
          مبالغ به ریال ذخیره می‌شوند؛ تاریخ‌های ورود و نمایش به تقویم شمسی هستند.
        </p>
      </header>
      {error && <Notice error>{error}</Notice>}
      {message && <Notice>{message}</Notice>}
      {projects.length === 0 ? (
        <Notice error>برای ایجاد قرارداد ابتدا یک پروژه ثبت کنید.</Notice>
      ) : (
        <>
          <form
            onSubmit={createContract}
            className="space-y-4 rounded-xl border border-border bg-card p-4 sm:p-5"
          >
            <h2 className="flex items-center gap-2 font-display font-bold">
              <Plus className="size-4 text-primary" />
              ثبت قرارداد و برنامهٔ اقساط
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <label className="space-y-1.5 text-sm font-medium">
                پروژه
                <select
                  required
                  value={projectId}
                  onChange={(event) => setProjectId(event.target.value)}
                  className="h-10 w-full rounded-md border border-input bg-background px-3"
                >
                  {projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.name} · {project.customer_name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1.5 text-sm font-medium">
                شمارهٔ پیش‌فاکتور مرتبط
                <Input
                  value={proformaNumber}
                  maxLength={60}
                  onChange={(event) => setProformaNumber(event.target.value)}
                />
              </label>
              <label className="space-y-1.5 text-sm font-medium">
                مبلغ قرارداد (ریال)
                <Input
                  required
                  type="number"
                  min="1"
                  step="1"
                  value={contractTotal}
                  onChange={(event) => setContractTotal(event.target.value)}
                />
              </label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {parts.map((part, index) => (
                <fieldset key={index} className="grid grid-cols-2 gap-3 rounded-lg border p-3">
                  <label className="col-span-2 space-y-1 text-sm font-medium">
                    مرحله
                    <Input
                      required
                      value={part.title}
                      onChange={(event) =>
                        setParts((previous) =>
                          previous.map((item, current) =>
                            current === index ? { ...item, title: event.target.value } : item,
                          ),
                        )
                      }
                    />
                  </label>
                  <label className="space-y-1 text-sm font-medium">
                    درصد
                    <Input
                      required
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={part.percentage}
                      onChange={(event) =>
                        setParts((previous) =>
                          previous.map((item, current) =>
                            current === index ? { ...item, percentage: event.target.value } : item,
                          ),
                        )
                      }
                    />
                  </label>
                  <label className="space-y-1 text-sm font-medium">
                    سررسید شمسی (اختیاری)
                    <Input
                      inputMode="numeric"
                      placeholder="۱۴۰۵/۰۸/۲۰"
                      value={part.dueDate}
                      onChange={(event) =>
                        setParts((previous) =>
                          previous.map((item, current) =>
                            current === index ? { ...item, dueDate: event.target.value } : item,
                          ),
                        )
                      }
                    />
                  </label>
                </fieldset>
              ))}
            </div>
            <label className="block space-y-1.5 text-sm font-medium">
              یادداشت قرارداد
              <Input
                value={contractNotes}
                onChange={(event) => setContractNotes(event.target.value)}
              />
            </label>
            <Button type="submit" disabled={busy}>
              {busy ? "در حال ثبت…" : "ثبت قرارداد"}
            </Button>
          </form>

          {contracts.length > 0 && (
            <form
              onSubmit={addCheck}
              className="mt-5 space-y-4 rounded-xl border border-border bg-card p-4 sm:p-5"
            >
              <h2 className="flex items-center gap-2 font-display font-bold">
                <Banknote className="size-5 text-primary" />
                ثبت چک دریافتی
              </h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <label className="space-y-1.5 text-sm font-medium">
                  قرارداد
                  <select
                    value={checkContractId}
                    onChange={(event) => setCheckContractId(event.target.value)}
                    className="h-10 w-full rounded-md border border-input bg-background px-3"
                  >
                    {contracts.map((contract) => (
                      <option key={contract.id} value={contract.id}>
                        {projects.find((project) => project.id === contract.project_id)?.name ??
                          "پروژه"}{" "}
                        · {contract.proforma_number || "بدون پیش‌فاکتور"}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1.5 text-sm font-medium">
                  شرح / شمارهٔ چک
                  <Input
                    required
                    value={checkTitle}
                    onChange={(event) => setCheckTitle(event.target.value)}
                  />
                </label>
                <label className="space-y-1.5 text-sm font-medium">
                  مبلغ (ریال)
                  <Input
                    required
                    type="number"
                    min="1"
                    step="1"
                    value={checkAmount}
                    onChange={(event) => setCheckAmount(event.target.value)}
                  />
                </label>
                <label className="space-y-1.5 text-sm font-medium">
                  شناسهٔ صیادی (۱۶ رقم)
                  <Input
                    inputMode="numeric"
                    maxLength={16}
                    value={sayadNumber}
                    onChange={(event) => setSayadNumber(event.target.value)}
                  />
                </label>
                <label className="space-y-1.5 text-sm font-medium">
                  شمارهٔ چک
                  <Input
                    value={checkNumber}
                    onChange={(event) => setCheckNumber(event.target.value)}
                  />
                </label>
                <label className="space-y-1.5 text-sm font-medium">
                  سررسید شمسی
                  <Input
                    required
                    inputMode="numeric"
                    placeholder="۱۴۰۵/۰۸/۲۰"
                    value={checkDueDate}
                    onChange={(event) => setCheckDueDate(event.target.value)}
                  />
                </label>
              </div>
              <Button type="submit" disabled={busy}>
                {busy ? "در حال ثبت…" : "ثبت چک"}
              </Button>
            </form>
          )}
        </>
      )}

      <section className="mt-6 space-y-4">
        <h2 className="font-display text-lg font-bold">قراردادها و سررسید پرداخت</h2>
        {contracts.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            هنوز قراردادی ثبت نشده است.
          </p>
        ) : (
          contracts.map((contract) => (
            <article key={contract.id} className="space-y-3 rounded-xl border bg-card p-4">
              <header className="flex flex-wrap justify-between gap-2 border-b pb-3">
                <div>
                  <h3 className="font-bold">
                    {projects.find((project) => project.id === contract.project_id)?.name ??
                      "پروژه"}
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    پیش‌فاکتور: {contract.proforma_number || "ثبت نشده"}
                  </p>
                </div>
                <div className="text-left">
                  <p className="font-bold">{fa(contract.total_amount)} ریال</p>
                  <select
                    aria-label={`وضعیت قرارداد ${contract.proforma_number}`}
                    value={contract.status}
                    onChange={(event) => void changeContractStatus(contract, event.target.value)}
                    className="mt-1 h-8 rounded-md border border-input bg-background px-2 text-sm"
                  >
                    <option value="draft">پیش‌نویس</option>
                    <option value="active">فعال</option>
                    <option value="completed">تکمیل‌شده</option>
                    <option value="cancelled">لغوشده</option>
                  </select>
                </div>
              </header>
              <div className="divide-y">
                {milestones
                  .filter((milestone) => milestone.contract_id === contract.id)
                  .map((milestone) => (
                    <div
                      key={milestone.id}
                      className="grid gap-2 py-3 text-sm sm:grid-cols-[minmax(0,1fr)_auto_auto]"
                    >
                      <div>
                        <p className="font-semibold">{milestone.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {milestone.percentage === null
                            ? "چک دریافتی"
                            : `${fa(milestone.percentage, 2)}٪`}
                          {" · "}
                          {milestone.due_date
                            ? formatPersianDate(milestone.due_date)
                            : "بدون سررسید"}
                          {milestone.sayad_number ? ` · صیادی ${milestone.sayad_number}` : ""}
                        </p>
                      </div>
                      <p className="font-semibold">{fa(milestone.amount)} ریال</p>
                      <select
                        aria-label={`وضعیت ${milestone.title}`}
                        value={milestone.status}
                        onChange={(event) =>
                          void changeStatus(milestone, event.target.value as Milestone["status"])
                        }
                        className="h-9 rounded-md border border-input bg-background px-2"
                      >
                        <option value="pending">در انتظار</option>
                        <option value="paid">پاس‌شده</option>
                        <option value="bounced">برگشتی</option>
                      </select>
                    </div>
                  ))}
              </div>
            </article>
          ))
        )}
      </section>
    </div>
  );

  async function changeContractStatus(contract: Contract, status: string) {
    if (!["draft", "active", "completed", "cancelled"].includes(status)) return;
    setError("");
    const { error: updateError } = await supabase
      .from("project_contracts")
      .update({
        status: status as Contract["status"],
        updated_at: new Date().toISOString(),
      })
      .eq("id", contract.id);
    if (updateError) {
      console.error("Unable to update a contract status.", updateError);
      setError("تغییر وضعیت قرارداد ذخیره نشد.");
    } else {
      await load();
    }
  }
}
