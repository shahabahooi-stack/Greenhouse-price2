import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Pencil, Printer, Save, Trash2, Truck, X } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { canManageRecord } from "@/integrations/supabase/roles";
import { usePortalAuth } from "./auth-context";
import {
  estimateFreight,
  LOGISTICS_BOM_STORAGE_KEY,
  type LogisticsBomLine,
} from "@/lib/erp-operations";

type Project = Database["public"]["Tables"]["projects"]["Row"];
type Manifest = Database["public"]["Tables"]["shipping_manifests"]["Row"];
const logisticsLineSchema = z.object({
  id: z.string(),
  group: z.string(),
  title: z.string(),
  quantity: z.number().finite().nonnegative(),
  unit: z.string(),
  source: z.string(),
  kgPerUnit: z.number().finite().positive().nullable(),
  lengthMetres: z.number().finite().positive().nullable(),
  totalLengthMetres: z.number().finite().positive().nullable(),
});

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

function readBomSnapshot(): LogisticsBomLine[] {
  const saved = localStorage.getItem(LOGISTICS_BOM_STORAGE_KEY);
  if (!saved) return [];
  const value: unknown = JSON.parse(saved);
  const parsed = z.array(logisticsLineSchema).safeParse(value);
  if (!parsed.success) throw new Error("مترهٔ ذخیره‌شده ساختار معتبر ندارد.");
  return parsed.data;
}

export function LogisticsModule() {
  const auth = usePortalAuth();
  const canEdit = Boolean(
    auth && canManageRecord(auth.role, "logistics", auth.permissions, auth.recordPermissions, "edit"),
  );
  const canDelete = Boolean(
    auth && canManageRecord(auth.role, "logistics", auth.permissions, auth.recordPermissions, "delete"),
  );
  const [projects, setProjects] = useState<Project[]>([]);
  const [manifests, setManifests] = useState<Manifest[]>([]);
  const [lines, setLines] = useState<LogisticsBomLine[]>([]);
  const [weights, setWeights] = useState<Record<string, string>>({});
  const [projectId, setProjectId] = useState("");
  const [manifestNumber, setManifestNumber] = useState("");
  const [driverName, setDriverName] = useState("");
  const [vehiclePlate, setVehiclePlate] = useState("");
  const [destination, setDestination] = useState("");
  const [editingManifest, setEditingManifest] = useState<{
    id: string;
    driver_name: string;
    vehicle_plate: string;
    destination: string;
    notes: string;
  } | null>(null);
  const [notes, setNotes] = useState("");
  const [flatbedLength, setFlatbedLength] = useState<12 | 13.6>(12);
  const [flatbedPayload, setFlatbedPayload] = useState("");
  const [khavarPayload, setKhavarPayload] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const [projectResult, manifestResult] = await Promise.all([
      supabase.from("projects").select("*").order("updated_at", { ascending: false }),
      supabase
        .from("shipping_manifests")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100),
    ]);
    if (projectResult.error || manifestResult.error) {
      const cause = projectResult.error ?? manifestResult.error;
      console.error("Unable to load logistics records.", cause);
      setError(
        "پروژه‌ها یا حواله‌های بارگیری بارگیری نشدند؛ migration و دسترسی نقش را بررسی کنید.",
      );
    } else {
      setProjects(projectResult.data ?? []);
      setManifests(manifestResult.data ?? []);
      setProjectId((current) => current || projectResult.data?.[0]?.id || "");
    }
    try {
      setLines(readBomSnapshot());
    } catch (cause) {
      console.error("Unable to read the latest bill of materials for logistics.", cause);
      setError((current) => current || "مترهٔ ذخیره‌شده برای برآورد بارگیری معتبر نیست.");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const effectiveLines = useMemo(
    () =>
      lines.map((line) => ({
        ...line,
        kgPerUnit:
          weights[line.id] !== undefined
            ? Number(weights[line.id]) > 0
              ? Number(weights[line.id])
              : null
            : line.kgPerUnit,
      })),
    [lines, weights],
  );
  const estimate = useMemo(
    () =>
      estimateFreight(
        effectiveLines,
        flatbedPayload.trim() ? Number(flatbedPayload) : null,
        khavarPayload.trim() ? Number(khavarPayload) : null,
        flatbedLength,
      ),
    [effectiveLines, flatbedPayload, khavarPayload, flatbedLength],
  );

  async function createManifest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!projectId) {
      setError("ابتدا یک پروژه انتخاب کنید.");
      return;
    }
    if (lines.length === 0) {
      setError("برای ثبت حواله، ابتدا متره را در ماژول محاسبه بارگذاری کنید.");
      return;
    }
    if (!manifestNumber.trim()) {
      setError("شمارهٔ حواله را وارد کنید.");
      return;
    }
    if (!flatbedPayload.trim() && estimate.longGoodsKnownKg > 0) {
      setError("برای برآورد تعداد کفی، ظرفیت بار مجاز کفی را وارد کنید.");
      return;
    }
    if (!khavarPayload.trim() && estimate.smallGoodsKnownKg > 0) {
      setError("برای برآورد تعداد خاور، ظرفیت بار مجاز خاور را وارد کنید.");
      return;
    }
    setBusy(true);
    const { error: insertError } = await supabase.from("shipping_manifests").insert({
      project_id: projectId,
      manifest_number: manifestNumber.trim(),
      bom_snapshot: effectiveLines,
      known_weight_kg: estimate.totalKnownKg,
      unknown_weight_items: estimate.unknownItems,
      flatbed_length_m: flatbedLength,
      flatbed_payload_kg: flatbedPayload.trim() ? Number(flatbedPayload) : null,
      flatbed_count: estimate.flatbedCount,
      khavar_payload_kg: khavarPayload.trim() ? Number(khavarPayload) : null,
      khavar_count: estimate.khavarCount,
      driver_name: driverName.trim(),
      vehicle_plate: vehiclePlate.trim(),
      destination: destination.trim(),
      notes: notes.trim(),
    });
    if (insertError) {
      console.error("Unable to create a shipping manifest.", insertError);
      setError(
        insertError.code === "23505"
          ? "این شمارهٔ حواله قبلاً ثبت شده است."
          : "ثبت حواله انجام نشد؛ اتصال، migration و دسترسی نقش را بررسی کنید.",
      );
    } else {
      setManifestNumber("");
      setDriverName("");
      setVehiclePlate("");
      setDestination("");
      setNotes("");
      setMessage("حواله و پکینگ‌لیست ثبت شد.");
      await load();
    }
    setBusy(false);
  }

  async function saveManifestEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const draft = editingManifest;
    if (!draft || !canEdit) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const { data: updated, error: updateError } = await supabase
        .from("shipping_manifests")
        .update({
          driver_name: draft.driver_name.trim(),
          vehicle_plate: draft.vehicle_plate.trim(),
          destination: draft.destination.trim(),
          notes: draft.notes.trim(),
        })
        .eq("id", draft.id)
        .select("id")
        .maybeSingle();
      if (updateError || !updated) {
        console.error("Unable to update a shipping manifest.", updateError);
        setError("ویرایش حواله انجام نشد؛ دسترسی مدیر برای این بخش را بررسی کنید.");
        return;
      }
      setEditingManifest(null);
      setMessage("اطلاعات حواله ویرایش شد.");
      await load();
    } catch (cause) {
      console.error("Unable to update a shipping manifest.", cause);
      setError("ویرایش حواله انجام نشد؛ اتصال را بررسی کنید.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteManifest(id: string) {
    if (!canDelete || !window.confirm("آیا از حذف این حوالهٔ بارگیری مطمئن هستید؟")) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const { data: deleted, error: deleteError } = await supabase
        .from("shipping_manifests")
        .delete()
        .eq("id", id)
        .select("id")
        .maybeSingle();
      if (deleteError || !deleted) {
        console.error("Unable to delete a shipping manifest.", deleteError);
        setError("حذف حواله انجام نشد؛ دسترسی مدیر برای این بخش را بررسی کنید.");
        return;
      }
      if (editingManifest?.id === id) setEditingManifest(null);
      setMessage("حوالهٔ بارگیری با موفقیت حذف شد.");
      await load();
    } catch (cause) {
      console.error("Unable to delete a shipping manifest.", cause);
      setError("حذف حواله انجام نشد؛ اتصال را بررسی کنید.");
    } finally {
      setBusy(false);
    }
  }

  function printManifest(manifest: Manifest) {
    const project = projects.find((item) => item.id === manifest.project_id);
    const storedLines = Array.isArray(manifest.bom_snapshot)
      ? (manifest.bom_snapshot as unknown as LogisticsBomLine[])
      : [];
    const rows = storedLines
      .map(
        (line) =>
          `<tr><td>${escapeHtml(line.title)}</td><td>${escapeHtml(line.group)}</td><td>${fa(line.quantity, 2)} ${escapeHtml(line.unit)}</td></tr>`,
      )
      .join("");
    const page = window.open("", "_blank");
    if (!page) {
      setError("پنجرهٔ چاپ باز نشد؛ اجازهٔ بازشدن پنجرهٔ جدید را فعال کنید.");
      return;
    }
    page.opener = null;
    page.document
      .write(`<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><title>حواله ${escapeHtml(manifest.manifest_number)}</title><style>
      body{font-family:Tahoma,Arial,sans-serif;color:#17221e;margin:32px}h1,h2{text-align:center}.head{display:flex;justify-content:space-between;border-bottom:2px solid #386b54;padding-bottom:16px}.meta{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:20px 0}table{width:100%;border-collapse:collapse}th,td{border:1px solid #9aa79f;padding:8px;text-align:right}.sign{display:grid;grid-template-columns:1fr 1fr;gap:80px;margin-top:90px;text-align:center}.muted{color:#516158;font-size:13px}@media print{body{margin:12mm}}
      </style><body><header class="head"><div><strong>کیان کشت یاران توس</strong><div class="muted">برگهٔ خروج انبار و پکینگ‌لیست</div></div><div>شماره حواله: ${escapeHtml(manifest.manifest_number)}</div></header>
      <h1>حوالهٔ بارگیری و تحویل</h1><div class="meta"><div>پروژه: ${escapeHtml(project?.name ?? "—")}</div><div>کارفرما: ${escapeHtml(project?.customer_name ?? "—")}</div><div>مقصد: ${escapeHtml(manifest.destination || "—")}</div><div>راننده: ${escapeHtml(manifest.driver_name || "—")}</div><div>پلاک خودرو: ${escapeHtml(manifest.vehicle_plate || "—")}</div><div>وزن معلوم: ${manifest.known_weight_kg === null ? "نامشخص" : `${fa(manifest.known_weight_kg, 2)} کیلوگرم`}</div><div>ناوگان تخمینی: ${manifest.flatbed_count} کفی ${manifest.flatbed_length_m ?? "—"} متری، ${manifest.khavar_count} خاور</div></div>
      ${manifest.unknown_weight_items.length ? `<p class="muted">اقلام با وزن نامشخص: ${manifest.unknown_weight_items.map(escapeHtml).join("، ")}</p>` : ""}
      <table><thead><tr><th>شرح کالا</th><th>گروه</th><th>مقدار</th></tr></thead><tbody>${rows}</tbody></table><p>توضیحات: ${escapeHtml(manifest.notes || "—")}</p>
      <div class="sign"><div>امضای انباردار<br><br>نام و امضا</div><div>تحویل‌گیرنده / راننده<br><br>نام و امضا</div><div>تأیید کارفرما<br><br>نام و امضا</div><div>تاریخ و مهر شرکت<br><br></div></div><script>window.print()</script></body></html>`);
    page.document.close();
  }

  if (loading) {
    return <p className="p-8 text-center text-sm text-muted-foreground">در حال بارگیری لجستیک…</p>;
  }

  return (
    <div>
      <header className="mb-6 space-y-1">
        <p className="text-xs font-semibold text-primary">عملیات و انبار</p>
        <h1 className="font-display text-2xl font-extrabold">لجستیک و بارگیری</h1>
        <p className="text-sm text-muted-foreground">
          وزن فقط از اقلام دارای واحد وزنی یا وزن واحد تأییدشده جمع می‌شود؛ وزن‌های نامعلوم مانع
          اعلام تخمین کامل ناوگان هستند.
        </p>
      </header>
      {error && <Notice error>{error}</Notice>}
      {message && <Notice>{message}</Notice>}
      {projects.length === 0 ? (
        <Notice error>برای ثبت پکینگ‌لیست ابتدا در بخش پروژه‌ها یک پروژه بسازید.</Notice>
      ) : (
        <form onSubmit={createManifest} className="space-y-5">
          <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
            <h2 className="mb-4 flex items-center gap-2 font-display font-bold">
              <Truck className="size-5 text-primary" />
              بارگیری از مترهٔ جاری
            </h2>
            {lines.length === 0 ? (
              <Notice>ابتدا متره را از بخش «متره و محاسبات» محاسبه کنید.</Notice>
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
                    شمارهٔ حواله
                    <Input
                      required
                      value={manifestNumber}
                      maxLength={60}
                      onChange={(event) => setManifestNumber(event.target.value)}
                    />
                  </label>
                  <label className="space-y-1.5 text-sm font-medium">
                    مقصد
                    <Input
                      value={destination}
                      onChange={(event) => setDestination(event.target.value)}
                    />
                  </label>
                  <label className="space-y-1.5 text-sm font-medium">
                    نام راننده
                    <Input
                      value={driverName}
                      onChange={(event) => setDriverName(event.target.value)}
                    />
                  </label>
                  <label className="space-y-1.5 text-sm font-medium">
                    پلاک خودرو
                    <Input
                      value={vehiclePlate}
                      maxLength={30}
                      onChange={(event) => setVehiclePlate(event.target.value)}
                    />
                  </label>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <label className="space-y-1.5 text-sm font-medium">
                    طول کفی
                    <select
                      value={flatbedLength}
                      onChange={(event) =>
                        setFlatbedLength(Number(event.target.value) as 12 | 13.6)
                      }
                      className="h-10 w-full rounded-md border border-input bg-background px-3"
                    >
                      <option value={12}>۱۲ متر</option>
                      <option value={13.6}>۱۳٫۶ متر</option>
                    </select>
                  </label>
                  <label className="space-y-1.5 text-sm font-medium">
                    ظرفیت بار مجاز هر کفی (کیلوگرم)
                    <Input
                      type="number"
                      min="1"
                      step="any"
                      value={flatbedPayload}
                      onChange={(event) => setFlatbedPayload(event.target.value)}
                    />
                  </label>
                  <label className="space-y-1.5 text-sm font-medium">
                    ظرفیت بار مجاز هر خاور (کیلوگرم)
                    <Input
                      type="number"
                      min="1"
                      step="any"
                      value={khavarPayload}
                      onChange={(event) => setKhavarPayload(event.target.value)}
                    />
                  </label>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <Stat label="وزن معلوم متره" value={`${fa(estimate.totalKnownKg, 2)} کیلوگرم`} />
                  <Stat label="مصالح خطی" value={`${fa(estimate.totalLinearMetres, 2)} متر`} />
                  <Stat
                    label={`کفی ${fa(flatbedLength)} متری`}
                    value={
                      estimate.flatbedCount === null
                        ? "نیازمند تکمیل اطلاعات"
                        : fa(estimate.flatbedCount)
                    }
                  />
                  <Stat
                    label="خاور"
                    value={
                      estimate.khavarCount === null
                        ? "نیازمند تکمیل اطلاعات"
                        : fa(estimate.khavarCount)
                    }
                  />
                </div>
                {estimate.warnings.map((warning) => (
                  <p key={warning} className="mt-3 text-sm text-amber-700">
                    {warning}
                  </p>
                ))}
                {estimate.unknownItems.length > 0 && (
                  <div className="mt-5 space-y-3 rounded-lg border border-amber-500/30 bg-amber-500/5 p-4">
                    <h3 className="font-semibold">وزن واحد اقلام نامشخص (کیلوگرم)</h3>
                    <p className="text-xs text-muted-foreground">
                      برای اقلام خطی، کیلوگرم بر متر و برای سایر اقلام، کیلوگرم بر واحد ثبت کنید.
                    </p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {effectiveLines
                        .filter((line) => estimate.unknownItems.includes(line.title))
                        .map((line) => (
                          <label key={line.id} className="space-y-1 text-sm">
                            <span>
                              {line.title} · {fa(line.quantity, 2)} {line.unit}
                            </span>
                            <Input
                              type="number"
                              min="0"
                              step="any"
                              value={weights[line.id] ?? ""}
                              onChange={(event) =>
                                setWeights((previous) => ({
                                  ...previous,
                                  [line.id]: event.target.value,
                                }))
                              }
                              aria-label={`وزن واحد ${line.title}`}
                            />
                          </label>
                        ))}
                    </div>
                  </div>
                )}
              </>
            )}
            <label className="mt-4 block space-y-1.5 text-sm font-medium">
              توضیحات بارگیری
              <Input value={notes} onChange={(event) => setNotes(event.target.value)} />
            </label>
            <Button className="mt-4" type="submit" disabled={busy || lines.length === 0}>
              {busy ? "در حال ثبت…" : "ثبت حواله و پکینگ‌لیست"}
            </Button>
          </section>
        </form>
      )}
      <section className="mt-6 space-y-3">
        <h2 className="font-display text-lg font-bold">حواله‌های ثبت‌شده</h2>
        {manifests.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            هنوز حواله‌ای ثبت نشده است.
          </p>
        ) : (
          manifests.map((manifest) => {
            const project = projects.find((item) => item.id === manifest.project_id);
            return (
              <article
                key={manifest.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4"
              >
                <div className="min-w-0 flex-1">
                  <h3 className="font-bold">{manifest.manifest_number}</h3>
                  <p className="text-sm text-muted-foreground">
                    {project?.name ?? "پروژه"} ·{" "}
                    {manifest.known_weight_kg === null
                      ? "وزن نامعلوم"
                      : `${fa(manifest.known_weight_kg, 2)} کیلوگرم`}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {manifest.flatbed_count === null
                      ? "کفی: اطلاعات ناکافی"
                      : `${fa(manifest.flatbed_count)} کفی`}{" "}
                    ·{" "}
                    {manifest.khavar_count === null
                      ? "خاور: اطلاعات ناکافی"
                      : `${fa(manifest.khavar_count)} خاور`}
                    {manifest.unknown_weight_items.length > 0 ? " · وزن برخی اقلام نامشخص است" : ""}
                  </p>
                  {editingManifest?.id === manifest.id ? (
                    <form onSubmit={(event) => void saveManifestEdit(event)} className="mt-3 grid gap-2 sm:grid-cols-2">
                      <Input
                        value={editingManifest.driver_name}
                        maxLength={120}
                        placeholder="نام راننده"
                        onChange={(event) =>
                          setEditingManifest((current) =>
                            current ? { ...current, driver_name: event.target.value } : current,
                          )
                        }
                      />
                      <Input
                        value={editingManifest.vehicle_plate}
                        maxLength={30}
                        placeholder="پلاک خودرو"
                        onChange={(event) =>
                          setEditingManifest((current) =>
                            current ? { ...current, vehicle_plate: event.target.value } : current,
                          )
                        }
                      />
                      <Input
                        value={editingManifest.destination}
                        maxLength={200}
                        placeholder="مقصد"
                        onChange={(event) =>
                          setEditingManifest((current) =>
                            current ? { ...current, destination: event.target.value } : current,
                          )
                        }
                      />
                      <Input
                        value={editingManifest.notes}
                        maxLength={2000}
                        placeholder="توضیحات"
                        onChange={(event) =>
                          setEditingManifest((current) =>
                            current ? { ...current, notes: event.target.value } : current,
                          )
                        }
                      />
                      <div className="flex gap-2 sm:col-span-2">
                        <Button type="submit" size="sm" disabled={busy}>
                          <Save className="size-4" /> ذخیره
                        </Button>
                        <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => setEditingManifest(null)}>
                          <X className="size-4" /> انصراف
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {manifest.driver_name || "راننده ثبت نشده"} · {manifest.vehicle_plate || "پلاک ثبت نشده"} · {manifest.destination || "مقصد ثبت نشده"}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" onClick={() => printManifest(manifest)}>
                    <Printer />
                    چاپ پکینگ‌لیست
                  </Button>
                  {canEdit && (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={busy || (editingManifest !== null && editingManifest.id !== manifest.id)}
                      onClick={() =>
                        setEditingManifest((current) =>
                          current?.id === manifest.id
                            ? null
                            : {
                                id: manifest.id,
                                driver_name: manifest.driver_name,
                                vehicle_plate: manifest.vehicle_plate,
                                destination: manifest.destination,
                                notes: manifest.notes,
                              },
                        )
                      }
                    >
                      <Pencil className="size-4" /> ویرایش
                    </Button>
                  )}
                  {canDelete && (
                    <Button
                      type="button"
                      variant="destructive"
                      disabled={busy || (editingManifest !== null && editingManifest.id !== manifest.id)}
                      onClick={() => void deleteManifest(manifest.id)}
                    >
                      <Trash2 className="size-4" /> حذف حواله
                    </Button>
                  )}
                </div>
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-background p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 font-display text-lg font-bold">{value}</p>
    </div>
  );
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character] ?? character;
  });
}
