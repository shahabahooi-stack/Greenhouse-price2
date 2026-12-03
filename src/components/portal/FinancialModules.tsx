import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Banknote, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FaDateInput } from "@/components/ui/fa-date-input";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { formatPersianDate, normalizeDateDigits } from "@/lib/erp-operations";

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

export function FinancialModules({
  projectId,
  canEdit,
  canDelete,
}: {
  projectId: string;
  canEdit: boolean;
  canDelete: boolean;
}) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [editingContract, setEditingContract] = useState<Contract | null>(null);
  const [editingMilestone, setEditingMilestone] = useState<Milestone | null>(null);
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
      supabase
        .from("project_contracts")
        .select("*")
        .eq("project_id", projectId)
        .order("created_at", { ascending: false }),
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
  }, [projectId]);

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
      const dueDate = part.dueDate.trim() || null;
      return { ...part, percentage: percentages[index] ?? 0, dueDate };
    });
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
    const dueDate = checkDueDate;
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
    if (!canEdit) return;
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

  async function saveContractEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const draft = editingContract;
    if (!draft || !canEdit) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const { data: updated, error: updateError } = await supabase
        .from("project_contracts")
        .update({
          proforma_number: draft.proforma_number.trim(),
          notes: draft.notes.trim(),
          status: draft.status,
          updated_at: new Date().toISOString(),
        })
        .eq("id", draft.id)
        .select("id")
        .maybeSingle();
      if (updateError || !updated) {
        console.error("Unable to edit a project contract.", updateError);
        setError("ویرایش قرارداد انجام نشد؛ مجوز مدیر را بررسی کنید.");
        return;
      }
      setEditingContract(null);
      setMessage("قرارداد ویرایش شد.");
      await load();
    } catch (cause) {
      console.error("Unable to edit a project contract.", cause);
      setError("ویرایش قرارداد انجام نشد؛ اتصال را بررسی کنید.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteContract(id: string) {
    if (!canDelete || !window.confirm("آیا از حذف قطعی این قرارداد و مراحل پرداخت آن مطمئن هستید؟")) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const { error: deleteError } = await supabase.from("project_contracts").delete().eq("id", id);
      if (deleteError) {
        console.error("Unable to delete a project contract.", deleteError);
        setError("حذف قرارداد انجام نشد؛ ابتدا اسناد وابسته را بررسی کنید.");
        return;
      }
      if (editingContract?.id === id) setEditingContract(null);
      setMessage("قرارداد حذف شد.");
      await load();
    } catch (cause) {
      console.error("Unable to delete a project contract.", cause);
      setError("حذف قرارداد انجام نشد؛ اتصال را بررسی کنید.");
    } finally {
      setBusy(false);
    }
  }

  async function saveMilestoneEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const draft = editingMilestone;
    if (!draft || !canEdit) return;
    const amount = Number(normalizeDateDigits(String(draft.amount)));
    if (!draft.title.trim() || !Number.isFinite(amount) || amount <= 0 || !draft.due_date) {
      setError("شرح، مبلغ و سررسید معتبر برای قسط یا چک لازم است.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const { data: updated, error: updateError } = await supabase
        .from("payment_milestones")
        .update({
          title: draft.title.trim(),
          amount: Math.round(amount),
          due_date: draft.due_date,
          sayad_number: draft.sayad_number?.trim() || null,
          check_number: draft.check_number?.trim() || "",
          updated_at: new Date().toISOString(),
        })
        .eq("id", draft.id)
        .select("id")
        .maybeSingle();
      if (updateError || !updated) {
        console.error("Unable to edit a payment milestone.", updateError);
        setError("ویرایش قسط یا چک انجام نشد؛ مجوز مدیر را بررسی کنید.");
        return;
      }
      setEditingMilestone(null);
      setMessage("قسط یا چک ویرایش شد.");
      await load();
    } catch (cause) {
      console.error("Unable to edit a payment milestone.", cause);
      setError("ویرایش قسط یا چک انجام نشد؛ اتصال را بررسی کنید.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteMilestone(id: string) {
    if (!canDelete || !window.confirm("آیا از حذف قطعی این قسط یا چک مطمئن هستید؟")) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const { error: deleteError } = await supabase.from("payment_milestones").delete().eq("id", id);
      if (deleteError) {
        console.error("Unable to delete a payment milestone.", deleteError);
        setError("حذف قسط یا چک انجام نشد؛ دسترسی را بررسی کنید.");
        return;
      }
      if (editingMilestone?.id === id) setEditingMilestone(null);
      setMessage("قسط یا چک حذف شد.");
      await load();
    } catch (cause) {
      console.error("Unable to delete a payment milestone.", cause);
      setError("حذف قسط یا چک انجام نشد؛ اتصال را بررسی کنید.");
    } finally {
      setBusy(false);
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
                    <FaDateInput
                      value={part.dueDate}
                      ariaLabel={`سررسید مرحله ${part.title}`}
                      onChange={(value) =>
                        setParts((previous) =>
                          previous.map((item, current) =>
                            current === index ? { ...item, dueDate: value } : item,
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
                  <FaDateInput
                    value={checkDueDate}
                    onChange={setCheckDueDate}
                    ariaLabel="سررسید چک"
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
                    disabled={!canEdit || busy}
                    className="mt-1 h-8 rounded-md border border-input bg-background px-2 text-sm"
                  >
                    <option value="draft">پیش‌نویس</option>
                    <option value="active">فعال</option>
                    <option value="completed">تکمیل‌شده</option>
                    <option value="cancelled">لغوشده</option>
                  </select>
                </div>
                <div className="flex gap-2">
                  {canEdit && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busy || (editingContract !== null && editingContract.id !== contract.id)}
                      onClick={() =>
                        setEditingContract((current) =>
                          current?.id === contract.id ? null : { ...contract },
                        )
                      }
                    >
                      <Pencil className="size-4" /> ویرایش
                    </Button>
                  )}
                  {canDelete && (
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      disabled={busy}
                      onClick={() => void deleteContract(contract.id)}
                    >
                      <Trash2 className="size-4" /> حذف
                    </Button>
                  )}
                </div>
              </header>
              {editingContract?.id === contract.id && (
                <form onSubmit={(event) => void saveContractEdit(event)} className="grid gap-2 sm:grid-cols-2">
                  <Input
                    value={editingContract.proforma_number}
                    maxLength={60}
                    placeholder="شماره پیش‌فاکتور"
                    onChange={(event) =>
                      setEditingContract((current) =>
                        current ? { ...current, proforma_number: event.target.value } : current,
                      )
                    }
                  />
                  <Input
                    className="sm:col-span-2"
                    value={editingContract.notes}
                    maxLength={2000}
                    placeholder="یادداشت قرارداد"
                    onChange={(event) =>
                      setEditingContract((current) =>
                        current ? { ...current, notes: event.target.value } : current,
                      )
                    }
                  />
                  <div className="flex gap-2 sm:col-span-2">
                    <Button type="submit" size="sm" disabled={busy}>
                      <Save className="size-4" /> ذخیره تغییرات
                    </Button>
                    <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => setEditingContract(null)}>
                      <X className="size-4" /> انصراف
                    </Button>
                  </div>
                </form>
              )}
              <div className="divide-y">
                {milestones
                  .filter((milestone) => milestone.contract_id === contract.id)
                  .map((milestone) =>
                    editingMilestone?.id === milestone.id ? (
                      <form
                        key={milestone.id}
                        onSubmit={(event) => void saveMilestoneEdit(event)}
                        className="grid gap-2 py-3 sm:grid-cols-2"
                      >
                        <Input
                          value={editingMilestone.title}
                          maxLength={200}
                          placeholder="شرح قسط یا چک"
                          onChange={(event) =>
                            setEditingMilestone((current) =>
                              current ? { ...current, title: event.target.value } : current,
                            )
                          }
                        />
                        <Input
                          type="number"
                          min="1"
                          value={String(editingMilestone.amount)}
                          placeholder="مبلغ (ریال)"
                          onChange={(event) =>
                            setEditingMilestone((current) =>
                              current ? { ...current, amount: Number(event.target.value) } : current,
                            )
                          }
                        />
                        <FaDateInput
                          value={editingMilestone.due_date ?? ""}
                          ariaLabel="سررسید قسط یا چک"
                          onChange={(due_date) =>
                            setEditingMilestone((current) =>
                              current ? { ...current, due_date: due_date || null } : current,
                            )
                          }
                        />
                        <Input
                          value={editingMilestone.sayad_number ?? ""}
                          maxLength={16}
                          placeholder="شناسه صیادی"
                          onChange={(event) =>
                            setEditingMilestone((current) =>
                              current
                                ? { ...current, sayad_number: event.target.value || null }
                                : current,
                            )
                          }
                        />
                        <Input
                          value={editingMilestone.check_number}
                          maxLength={100}
                          placeholder="شماره چک"
                          onChange={(event) =>
                            setEditingMilestone((current) =>
                              current ? { ...current, check_number: event.target.value } : current,
                            )
                          }
                        />
                        <div className="flex gap-2">
                          <Button type="submit" size="sm" disabled={busy}>
                            <Save className="size-4" /> ذخیره
                          </Button>
                          <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => setEditingMilestone(null)}>
                            <X className="size-4" /> انصراف
                          </Button>
                        </div>
                      </form>
                    ) : (
                      <div
                        key={milestone.id}
                        className="grid gap-2 py-3 text-sm sm:grid-cols-[minmax(0,1fr)_auto_auto_auto]"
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
                          disabled={!canEdit || busy}
                          onChange={(event) =>
                            void changeStatus(milestone, event.target.value as Milestone["status"])
                          }
                          className="h-9 rounded-md border border-input bg-background px-2"
                        >
                          <option value="pending">در انتظار</option>
                          <option value="paid">پاس‌شده</option>
                          <option value="bounced">برگشتی</option>
                        </select>
                        <div className="flex gap-1">
                          {canEdit && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={busy || (editingMilestone !== null && editingMilestone.id !== milestone.id)}
                              onClick={() =>
                                setEditingMilestone((current) =>
                                  current?.id === milestone.id ? null : { ...milestone },
                                )
                              }
                            >
                              <Pencil className="size-4" /> ویرایش
                            </Button>
                          )}
                          {canDelete && (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                              disabled={busy}
                              onClick={() => void deleteMilestone(milestone.id)}
                            >
                              <Trash2 className="size-4" /> حذف
                            </Button>
                          )}
                        </div>
                      </div>
                    ),
                  )}
              </div>
            </article>
          ))
        )}
      </section>
    </div>
  );

  async function changeContractStatus(contract: Contract, status: string) {
    if (!canEdit || !["draft", "active", "completed", "cancelled"].includes(status)) return;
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
