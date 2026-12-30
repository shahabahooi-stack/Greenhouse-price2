import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Printer, LoaderCircle, Share2, CircleCheck, FilePlus2 } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { Button } from "@/components/ui/button";
import { FaDateInput } from "@/components/ui/fa-date-input";
import type { Inputs } from "@/lib/metrage";
import {
  hasCorridor,
  totalLength,
  corridorWidth,
  corridorDoubleWindow,
} from "@/lib/greenhouse-layout";
import { quoteProformaAmounts } from "@/lib/proforma";
import { calculateQuote, emptyQuote } from "@/lib/workbook-metrage";
import { dimensionErrors } from "@/lib/dimension-validation";
import { companyConditions } from "@/lib/proforma-content";
import { sentProformaDraft, type SentProformaDraft } from "@/lib/sent-proformas";
import { formatProjectArea, type ProjectLocation } from "@/lib/site-location";
import { createModelShareUrl } from "@/lib/model-share";
import { normalizeMobile } from "@/lib/model-access";
import { formatPersianDate, normalizeDateDigits, todayIsoDate } from "@/lib/erp-operations";
import { supabase } from "@/integrations/store/client";
import { usePortalAuth } from "@/components/portal/auth-context";
import { exportPagesToPdf } from "@/lib/pdf-export";
import {
  draftFromRow,
  type ProformaDescription,
  type ProformaDraft,
  type ProformaSpecs,
} from "@/lib/proforma-drafts";
import letterhead from "@/assets/proforma/letterhead.png.asset.json";
import footer from "@/assets/proforma/footer.png.asset.json";
import signature from "@/assets/proforma/signature.png.asset.json";
import stamp from "@/assets/proforma/stamp.png.asset.json";
import watermark from "@/assets/proforma/watermark.jpg.asset.json";
import { Plan, Front } from "./GreenhouseDrawings";
import { GreenhouseSide } from "./GreenhouseSide";
import { SitePlan } from "./SitePlan";

const fa = (n: number, digits = 0) =>
  new Intl.NumberFormat("fa-IR", { maximumFractionDigits: digits }).format(n);

const MANUAL_ROW_ID = "manual-item";
type InvoiceRow = { id: string; title: string; description: string; rate: number; amount: number };

type DraftSnapshot = {
  customer: string;
  customer_mobile: string;
  number: string;
  date: string;
  payment: string;
  conditions: string[];
  descriptions: Record<string, ProformaDescription>;
  specs: ProformaSpecs;
  prices: Record<string, number> | null;
  show_stamp: boolean;
  show_signature: boolean;
  manual_item: { enabled: boolean; title: string; description: string; amount_rial: number };
};

async function saveDraftSilently(id: string, snapshot: DraftSnapshot) {
  try {
    await supabase
      .from("proforma_drafts")
      .update({ ...snapshot, updated_at: new Date().toISOString() })
      .eq("id", id);
  } catch (cause) {
    console.error("Unable to flush the proforma draft on unmount.", cause);
  }
}

export function Proforma({
  p,
  prices,
  pricesReady,
  gutterSlope,
  projectLocation,
  intendedCrop,
  specs,
  onApplySpecs,
  onMarkSent,
  newProformaSignal = 0,
  onNewProformaSignalConsumed,
}: {
  p: Inputs;
  prices: Record<string, number>;
  pricesReady: boolean;
  gutterSlope: number;
  projectLocation: ProjectLocation;
  intendedCrop: string;
  specs: ProformaSpecs;
  onApplySpecs: (specs: ProformaSpecs) => void;
  onMarkSent: (record: SentProformaDraft) => Promise<string | null>;
  newProformaSignal?: number;
  onNewProformaSignalConsumed?: () => void;
}) {
  const auth = usePortalAuth();
  const [customer, setCustomer] = useState("");
  const [mobile, setMobile] = useState("");
  const [number, setNumber] = useState("");
  const [date, setDate] = useState(todayIsoDate);
  const [payment, setPayment] = useState("نقد");
  const [descriptions, setDescriptions] = useState<
    Record<string, { source: string; value: string }>
  >({});
  const [conditions, setConditions] = useState<string[]>(() => [...companyConditions]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [modelUrl, setModelUrl] = useState("");
  const [shareStatus, setShareStatus] = useState("");
  const [sentFeedback, setSentFeedback] = useState("");
  const [drafts, setDrafts] = useState<ProformaDraft[]>([]);
  const [draftId, setDraftId] = useState("");
  const [draftLoading, setDraftLoading] = useState(true);
  const [draftBusy, setDraftBusy] = useState(false);
  const [draftStatus, setDraftStatus] = useState("");
  const [draftError, setDraftError] = useState("");
  const [draftPrices, setDraftPrices] = useState<Record<string, number> | null>(null);
  const [showStamp, setShowStamp] = useState(true);
  const [showSignature, setShowSignature] = useState(true);
  const [manualEnabled, setManualEnabled] = useState(false);
  const [manualTitle, setManualTitle] = useState("");
  const [manualDescription, setManualDescription] = useState("");
  const [manualAmount, setManualAmount] = useState("");
  const pages = useRef<HTMLDivElement>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latestDraft = useRef<{ id: string; snapshot: DraftSnapshot } | null>(null);

  const normalizedMobile = normalizeMobile(mobile);
  const snapshot: DraftSnapshot = {
    customer,
    customer_mobile: normalizedMobile,
    number,
    date,
    payment,
    conditions,
    descriptions,
    specs,
    prices: draftPrices,
    show_stamp: showStamp,
    show_signature: showSignature,
    manual_item: {
      enabled: manualEnabled,
      title: manualTitle,
      description: manualDescription,
      amount_rial: Math.max(
        0,
        Math.round(Number(normalizeDateDigits(manualAmount).replace(/[^\d]/g, "")) || 0),
      ),
    },
  };

  const persistDraft = async (id: string, next: DraftSnapshot) => {
    const { error: saveError } = await supabase
      .from("proforma_drafts")
      .update({ ...next, updated_at: new Date().toISOString() })
      .eq("id", id);
    if (saveError) {
      console.error("Unable to save the proforma draft on the server.", saveError);
      setDraftError("ذخیرهٔ خودکار پیش‌فاکتور روی سرور انجام نشد؛ اتصال را بررسی کنید.");
      setDraftStatus("");
      return;
    }
    setDraftError("");
    setDraftStatus("روی سرور ذخیره شد");
    setDrafts((previous) =>
      previous.map((draft) =>
        draft.id === id
          ? {
              ...draft,
              ...next,
              customerMobile: next.customer_mobile,
              showStamp: next.show_stamp,
              showSignature: next.show_signature,
              manualItem: {
                enabled: next.manual_item.enabled,
                title: next.manual_item.title,
                description: next.manual_item.description,
                amountRial: next.manual_item.amount_rial,
              },
            }
          : draft,
      ),
    );
  };

  const applyDraft = (
    draft: ProformaDraft,
    options?: { applySpecs?: boolean; useCurrentPrices?: boolean },
  ) => {
    setDraftId(draft.id);
    setCustomer(draft.customer);
    setMobile(draft.customerMobile);
    setNumber(draft.number);
    setDate(draft.date || todayIsoDate());
    setPayment(draft.payment || "نقد");
    setDescriptions(draft.descriptions ?? {});
    setConditions(draft.conditions.length ? draft.conditions : [...companyConditions]);
    // پیش‌فاکتور فعال باید تغییرات جاری (ابعاد/قیمت) را بگیرد؛ پیش‌فاکتور قدیمی که
    // کاربر خودش از فهرست باز می‌کند، عکس قیمت خودش را نگه می‌دارد.
    setDraftPrices(
      options?.useCurrentPrices
        ? { ...prices }
        : (draft.prices ?? { ...prices }),
    );
    setShowStamp(draft.showStamp);
    setShowSignature(draft.showSignature);
    setManualEnabled(draft.manualItem.enabled);
    setManualTitle(draft.manualItem.title);
    setManualDescription(draft.manualItem.description);
    setManualAmount(draft.manualItem.amountRial > 0 ? String(draft.manualItem.amountRial) : "");
    // بازیابی خودکار هنگام باز شدن تب پیش‌فاکتور نباید مشخصات فعلی صفحهٔ محاسبات را
    // با عکس قدیمی همان پیش‌فاکتور عوض کند؛ فقط انتخاب صریح یک پیش‌فاکتور آن را بازیابی می‌کند.
    if (draft.specs && options?.applySpecs !== false) onApplySpecs(draft.specs);
    setDraftStatus("بازیابی شد از سرور");
  };

  const createDraft = async (): Promise<ProformaDraft | null> => {
    const userId = auth?.userId;
    if (!userId) return null;
    const { data: allocated, error: numberError } = await supabase.rpc(
      "allocate_proforma_number",
      {},
    );
    if (numberError || typeof allocated !== "string" || !allocated.trim()) {
      console.error("Unable to allocate a proforma number.", numberError);
      setDraftError("شمارهٔ خودکار پیش‌فاکتور از سرور دریافت نشد؛ چند لحظه بعد دوباره تلاش کنید.");
      return null;
    }
    const id =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `draft-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const now = new Date().toISOString();
    const frozenPrices: Record<string, number> = { ...prices };
    const draft: ProformaDraft = {
      id,
      number: allocated.trim(),
      customer: "",
      customerMobile: "",
      date: todayIsoDate(),
      payment: "نقد",
      conditions: [...companyConditions],
      descriptions: {},
      specs,
      prices: frozenPrices,
      showStamp: true,
      showSignature: true,
      manualItem: { enabled: false, title: "", description: "", amountRial: 0 },
      user_id: userId,
      created_at: now,
      updated_at: now,
    };
    const { error: insertError } = await supabase.from("proforma_drafts").insert({
      id: draft.id,
      number: draft.number,
      customer: draft.customer,
      customer_mobile: draft.customerMobile,
      date: draft.date,
      payment: draft.payment,
      conditions: draft.conditions,
      descriptions: draft.descriptions,
      specs: draft.specs,
      prices: draft.prices,
      show_stamp: draft.showStamp,
      show_signature: draft.showSignature,
      manual_item: {
        enabled: draft.manualItem.enabled,
        title: draft.manualItem.title,
        description: draft.manualItem.description,
        amount_rial: draft.manualItem.amountRial,
      },
      created_at: now,
      updated_at: now,
    });
    if (insertError) {
      console.error("Unable to create a proforma draft on the server.", insertError);
      setDraftError("ساخت پیش‌فاکتور جدید روی سرور انجام نشد؛ دوباره تلاش کنید.");
      return null;
    }
    setDraftError("");
    setDrafts((previous) => [draft, ...previous.filter((item) => item.id !== id)]);
    return draft;
  };

  useEffect(() => {
    if (!auth?.userId) {
      setDraftLoading(false);
      setDraftError("برای ذخیرهٔ پیش‌فاکتور روی سرور باید وارد حساب خود شوید.");
      return;
    }
    // صبر تا قیمت‌های شرکت بارگیری شود؛ عکس قیمت پیش‌فاکتور جدید باید کامل باشد.
    if (!pricesReady) return;
    let active = true;
    void (async () => {
      setDraftLoading(true);
      const { data, error: loadError } = await supabase
        .from("proforma_drafts")
        .select("*")
        .order("updated_at", { ascending: false });
      if (!active) return;
      if (loadError) {
        console.error("Unable to load proforma drafts from the server.", loadError);
        setDraftLoading(false);
        setDraftError("پیش‌فاکتور ذخیره‌شده از سرور خوانده نشد؛ اتصال را بررسی کنید.");
        return;
      }
      const rows = (Array.isArray(data) ? data : []).map((row) =>
        draftFromRow(row as Record<string, unknown>),
      );
      setDrafts(rows);
      setDraftLoading(false);
      const latest = rows[0];
      if (latest) {
        // پیش‌فاکتور فعال باید تغییرات جاری صفحهٔ محاسبات را بگیرد، نه عکس قیمت قدیمی.
        applyDraft(latest, { applySpecs: false, useCurrentPrices: true });
        return;
      }
      const created = await createDraft();
      if (active && created) applyDraft(created);
    })();
    return () => {
      active = false;
    };
    // با تغییر حساب کاربری یا آماده شدن قیمت‌های شرکت دوباره بارگیری می‌شود.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth?.userId, pricesReady]);

  useEffect(() => {
    latestDraft.current = draftId && !draftLoading ? { id: draftId, snapshot } : null;
  });

  useEffect(
    () => () => {
      const latest = latestDraft.current;
      if (latest) void saveDraftSilently(latest.id, latest.snapshot);
    },
    [],
  );

  useEffect(() => {
    if (draftLoading || !draftId) return;
    setDraftStatus("در حال ذخیره…");
    const timer = setTimeout(() => {
      void persistDraft(draftId, snapshot);
    }, 500);
    saveTimer.current = timer;
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    draftLoading,
    draftId,
    customer,
    mobile,
    number,
    date,
    payment,
    conditions,
    descriptions,
    specs,
    draftPrices,
    showStamp,
    showSignature,
    manualEnabled,
    manualTitle,
    manualDescription,
    manualAmount,
  ]);

  useEffect(() => {
    try {
      // توکن دسترسی همان شناسهٔ پیش‌فاکتور است؛ کارفرما با شماره موبایل همین پیش‌فاکتور وارد می‌شود.
      const token = draftId && normalizedMobile ? draftId : undefined;
      setModelUrl(createModelShareUrl(window.location.origin, p, gutterSlope, token));
      setShareStatus("");
    } catch (cause) {
      console.error("Unable to create a shareable 3D model link.", cause);
      setModelUrl("");
      setShareStatus("ابعاد این پروژه خارج از محدودهٔ امن نمایش آنلاین سه‌بعدی است.");
    }
  }, [p, gutterSlope, draftId, normalizedMobile]);

  // مبلغ پیش‌فاکتور از قیمت‌های تثبیت‌شدهٔ همان پیش‌فاکتور حساب می‌شود، نه قیمت‌های
  // جاری شرکت؛ بنابراین تغییر بعدی قیمت‌ها مبلغ پیش‌فاکتورهای قبلی را عوض نمی‌کند.
  const effectivePrices = draftPrices ?? prices;
  const frozenQuote = useMemo(() => {
    const dimensionIssues = Object.values(dimensionErrors(p));
    if (dimensionIssues.length > 0) return emptyQuote(dimensionIssues, specs.metalType);
    return calculateQuote(
      p,
      specs.selected,
      specs.climate,
      effectivePrices,
      effectivePrices["__profit"] ?? 0,
      specs.metalType,
    );
  }, [p, specs.selected, specs.climate, specs.metalType, effectivePrices]);
  const amounts = useMemo(
    () => quoteProformaAmounts(frozenQuote, p.coveringMaterial, p),
    [frozenQuote, p.coveringMaterial],
  );
  const manualAmountRial = Math.max(
    0,
    Math.round(Number(normalizeDateDigits(manualAmount).replace(/[^\d]/g, "")) || 0),
  );
  const manualRows: InvoiceRow[] =
    manualEnabled && manualAmountRial > 0
      ? [
          {
            id: MANUAL_ROW_ID,
            title: manualTitle.trim() || "آیتم دستی",
            description: manualDescription.trim(),
            rate: 0,
            amount: manualAmountRial,
          },
        ]
      : [];
  const invoiceRows: InvoiceRow[] = [...amounts.rows, ...manualRows];
  const grandTotal = amounts.total + (manualRows[0]?.amount ?? 0);
  const hasInvoiceContent = frozenQuote.groups.length > 0 || manualRows.length > 0;
  const descriptionFor = (row: InvoiceRow) => {
    if (row.id === MANUAL_ROW_ID) return row.description;
    const edited = descriptions[row.id];
    return edited?.source === row.description ? edited.value : row.description;
  };
  const incomplete = frozenQuote.missing.length > 0 || frozenQuote.issues.length > 0;
  const draft = incomplete || grandTotal <= 0;
  const ready =
    amounts.squareMetres > 0 &&
    hasInvoiceContent &&
    customer.trim().length > 0 &&
    number.trim().length > 0;

  const shareModel = async () => {
    if (!modelUrl) return;
    setShareStatus("");
    try {
      if (navigator.share) {
        await navigator.share({
          title: "نمای سه‌بعدی گلخانه",
          text: "برای دیدن مدل سه‌بعدی گلخانه این لینک را باز کنید:",
          url: modelUrl,
        });
        return;
      }
      await navigator.clipboard.writeText(modelUrl);
      setShareStatus("لینک نمایش سه‌بعدی کپی شد.");
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === "AbortError") return;
      console.error("Unable to share the 3D model link.", cause);
      setShareStatus("اشتراک‌گذاری خودکار انجام نشد؛ لینک کنار QR را باز یا دستی کپی کنید.");
    }
  };

  const startNewProforma = async () => {
    if (draftBusy || draftLoading) return;
    setDraftBusy(true);
    setSentFeedback("");
    setError("");
    clearTimeout(saveTimer.current);
    const created = await createDraft();
    if (created) {
      setDraftId(created.id);
      // عکس قیمت باید از قیمت‌های جاری همین لحظه باشد، نه پیش‌فاکتور قبلی.
      setDraftPrices(created.prices);
      setCustomer("");
      setMobile("");
      setNumber(created.number);
      setDate(created.date);
      setPayment("نقد");
      setDescriptions({});
      setConditions([...companyConditions]);
      setShowStamp(true);
      setShowSignature(true);
      setManualEnabled(false);
      setManualTitle("");
      setManualDescription("");
      setManualAmount("");
      setDraftStatus("پیش‌فاکتور جدید ساخته شد");
    }
    setDraftBusy(false);
  };

  // دکمهٔ تب محاسبه: قیمت‌های این همان پیش‌فاکتور با نرخ‌های جاری هم‌تراز می‌شود.
  // شمارهٔ پیش‌فاکتور عوض نمی‌شود؛ پیش‌فاکتور جدید فقط با دکمهٔ «پیش‌فاکتور جدید» ساخته می‌شود.
  const handledNewSignal = useRef(0);
  useEffect(() => {
    if (!newProformaSignal || newProformaSignal === handledNewSignal.current) return;
    if (draftLoading || !draftId || !pricesReady) return;
    handledNewSignal.current = newProformaSignal;
    setDraftPrices({ ...prices });
    setDraftStatus("قیمت‌ها با نرخ‌های جاری این پیش‌فاکتور هم‌تراز شد");
    onNewProformaSignalConsumed?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newProformaSignal, draftLoading, draftId, pricesReady]);

  const openDraft = async (id: string) => {
    if (!id || id === draftId) return;
    const next = drafts.find((item) => item.id === id);
    if (!next) return;
    clearTimeout(saveTimer.current);
    if (draftId && !draftLoading) await saveDraftSilently(draftId, snapshot);
    setSentFeedback("");
    await applyDraft(next);
  };

  const printInvoice = () => {
    if (!ready || busy) return;
    setError("");
    window.print();
  };

  const markAsSent = async () => {
    if (!ready || busy) return;
    setSentFeedback("");
    const result = await onMarkSent(
      sentProformaDraft(
        {
          customer: customer.trim(),
          number: number.trim(),
          date: date.trim(),
          totalRial: grandTotal,
          squareMetres: amounts.squareMetres,
        },
        p,
      ),
    );
    setSentFeedback(result ?? "پیش‌فاکتور به فهرست ارسال‌شده‌ها اضافه شد.");
  };

  const exportPDF = async () => {
    if (!pages.current || !ready || busy) return;
    setBusy(true);
    setError("");
    try {
      const elements = Array.from(pages.current.querySelectorAll<HTMLElement>(".invoice-page"));
      const safe = (text: string) => text.trim().replace(/[^\p{L}\p{N}]+/gu, "-") || "بدون-نام";
      const result = await exportPagesToPdf({
        pages: elements,
        orientation: "portrait",
        pageWidthMm: 210,
        pageHeightMm: 297,
        pixelWidth: 794,
        pixelHeight: 1123,
        filename: `پیشنهاد-قیمت-${safe(customer)}-${safe(number)}.pdf`,
      });
      if (result.failed.length > 0) {
        setError(
          `صفحه‌های ${result.failed.map((index) => fa(index + 1)).join("، ")} در فایل PDF نیامد؛ دوباره تلاش کنید.`,
        );
      }
    } catch (cause) {
      console.error("Unable to export the proforma PDF.", cause);
      setError(
        "ذخیرهٔ PDF انجام نشد؛ دوباره تلاش کنید یا از چاپگر، گزینهٔ ذخیره به‌صورت PDF را انتخاب کنید.",
      );
    } finally {
      setBusy(false);
    }
  };

  const renderTable = (start: number, end: number, showTotal = false) => (
    <table className="invoice-table">
      <colgroup>
        <col className="invoice-col-name" />
        <col className="invoice-col-description" />
        <col className="invoice-col-area" />
        <col className="invoice-col-unit" />
        <col className="invoice-col-rate" />
        <col className="invoice-col-total" />
      </colgroup>
      <thead>
        <tr>
          <th>موارد</th>
          <th>توضیحات</th>
          <th>متراژ</th>
          <th>واحد</th>
          <th>قیمت واحد</th>
          <th>قیمت کل (ریال)</th>
        </tr>
      </thead>
      <tbody>
        {invoiceRows.slice(start, end).map((row) => (
          <tr key={row.id}>
            <td>{row.title}</td>
            <td className="invoice-description whitespace-pre-wrap">{descriptionFor(row)}</td>
            <td>{row.id === MANUAL_ROW_ID ? "—" : fa(amounts.squareMetres, 1)}</td>
            <td>
              {row.id === MANUAL_ROW_ID ? (
                "—"
              ) : (
                <>
                  متر مربع
                  <br />
                  (m²)
                </>
              )}
            </td>
            <td>{row.rate ? fa(row.rate) : "—"}</td>
            <td>{row.amount ? fa(row.amount) : "—"}</td>
          </tr>
        ))}
        {showTotal && (
          <tr className="invoice-sum">
            <th colSpan={2}>جمع کل:</th>
            <td>{fa(amounts.squareMetres, 1)}</td>
            <td>متر مربع</td>
            <td>{fa(amounts.unitTotal)}</td>
            <td data-testid="invoice-total">{fa(grandTotal)}</td>
          </tr>
        )}
      </tbody>
    </table>
  );

  return (
    <section className="min-w-0 space-y-5">
      <div className="invoice-controls space-y-4 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl font-bold">صدور پیش‌فاکتور</h2>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" disabled={!ready || busy} onClick={printInvoice}>
              <Printer />
              چاپ
            </Button>
            <Button disabled={!ready || busy} onClick={exportPDF}>
              {busy ? <LoaderCircle className="animate-spin" /> : <Download />}
              {busy ? "آماده‌سازی PDF" : "دریافت PDF کامل کارفرما"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={!ready || busy}
              onClick={() => void markAsSent()}
            >
              <CircleCheck />
              ثبت پیش‌فاکتور ارسال‌شده
            </Button>
          </div>
        </div>
        {sentFeedback && (
          <p className="text-sm text-muted-foreground" role="status">
            {sentFeedback}
          </p>
        )}
        <div className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-card p-3">
          <label className="min-w-[220px] flex-1 space-y-1 text-sm">
            <span>پیش‌فاکتورهای من (ذخیره‌شده روی سرور)</span>
            <select
              value={draftId}
              disabled={draftLoading || drafts.length === 0}
              onChange={(event) => void openDraft(event.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2"
            >
              {drafts.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.number} · {item.customer || "بدون کارفرما"} ·{" "}
                  {item.date ? formatPersianDate(item.date) : "—"}
                </option>
              ))}
            </select>
          </label>
          <Button
            type="button"
            variant="outline"
            disabled={draftBusy || draftLoading}
            onClick={() => void startNewProforma()}
          >
            {draftBusy ? <LoaderCircle className="animate-spin" /> : <FilePlus2 />}
            پیش‌فاکتور جدید
          </Button>
          <span className="pb-2 text-xs text-muted-foreground" role="status">
            {draftLoading ? "در حال خواندن از سرور…" : draftStatus}
          </span>
        </div>
        {draftError && (
          <p className="text-sm text-destructive" role="alert">
            {draftError}
          </p>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-sm">
            <span>نام کارفرما</span>
            <input
              className="w-full rounded-md border border-input bg-background px-3 py-2"
              value={customer}
              onChange={(event) => setCustomer(event.target.value)}
            />
          </label>
          <label className="space-y-1 text-sm">
            <span>شماره موبایل کارفرما (برای ورود به نمای سه‌بعدی)</span>
            <input
              className="w-full rounded-md border border-input bg-background px-3 py-2 tabular-nums"
              inputMode="tel"
              dir="ltr"
              value={mobile}
              placeholder="09xxxxxxxxx"
              onChange={(event) => setMobile(event.target.value)}
            />
            {mobile.trim() && !normalizedMobile && (
              <span className="block text-xs text-destructive">
                شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود.
              </span>
            )}
          </label>
          <label className="space-y-1 text-sm">
            <span>شماره پیش‌فاکتور (خودکار)</span>
            <input
              className="w-full rounded-md border border-input bg-background px-3 py-2 font-semibold"
              value={number}
              dir="ltr"
              readOnly
              placeholder="در حال دریافت شماره…"
            />
          </label>
          <label className="space-y-1 text-sm">
            <span>تاریخ</span>
            <FaDateInput value={date} onChange={setDate} ariaLabel="تاریخ پیش‌فاکتور" />
          </label>
          <label className="space-y-1 text-sm">
            <span>نحوه پرداخت</span>
            <input
              className="w-full rounded-md border border-input bg-background px-3 py-2"
              value={payment}
              onChange={(event) => setPayment(event.target.value)}
            />
          </label>
          <div className="grid gap-2 sm:col-span-2 sm:grid-cols-2">
            <label className="flex items-center gap-2 rounded-md border border-input bg-background px-3 py-2 text-sm">
              <input
                type="checkbox"
                className="size-4 accent-primary"
                checked={showStamp}
                onChange={(event) => setShowStamp(event.target.checked)}
              />
              <span>نمایش مهر شرکت روی پیش‌فاکتور</span>
            </label>
            <label className="flex items-center gap-2 rounded-md border border-input bg-background px-3 py-2 text-sm">
              <input
                type="checkbox"
                className="size-4 accent-primary"
                checked={showSignature}
                onChange={(event) => setShowSignature(event.target.checked)}
              />
              <span>نمایش امضا روی پیش‌فاکتور</span>
            </label>
          </div>
          <label className="flex items-center gap-2 self-end rounded-md border border-input bg-background px-3 py-2 text-sm sm:col-span-2">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={manualEnabled}
              onChange={(event) => setManualEnabled(event.target.checked)}
            />
            <span>افزودن آیتم دستی به پیش‌فاکتور</span>
          </label>
          {manualEnabled && (
            <div className="grid gap-3 rounded-md border border-input bg-background p-3 sm:col-span-2 sm:grid-cols-2">
              <label className="space-y-1 text-sm">
                <span>عنوان آیتم دستی</span>
                <input
                  className="w-full rounded-md border border-input bg-card px-3 py-2"
                  value={manualTitle}
                  placeholder="مثلا حمل و نقل یا تجهیزات اضافه"
                  onChange={(event) => setManualTitle(event.target.value)}
                />
              </label>
              <label className="space-y-1 text-sm">
                <span>مبلغ دستی (ریال)</span>
                <input
                  className="w-full rounded-md border border-input bg-card px-3 py-2 tabular-nums"
                  inputMode="numeric"
                  dir="ltr"
                  value={manualAmount}
                  placeholder="مبلغ به ریال"
                  onChange={(event) => setManualAmount(event.target.value)}
                />
              </label>
              <label className="space-y-1 text-sm sm:col-span-2">
                <span>توضیحات آیتم دستی (اختیاری)</span>
                <textarea
                  rows={2}
                  className="w-full rounded-md border border-input bg-card p-3"
                  value={manualDescription}
                  onChange={(event) => setManualDescription(event.target.value)}
                />
              </label>
            </div>
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          شمارهٔ پیش‌فاکتور خودکار از سرور گرفته می‌شود و بین همهٔ حساب‌ها یکتا است. تا وقتی دکمهٔ
          «پیش‌فاکتور جدید» را نزنید، همین پیش‌فاکتور با همهٔ توضیحات و مشخصات روی سرور نگه داشته
          می‌شود.
        </p>
        <p className="text-sm text-muted-foreground">
          واحد مبالغ فرم رسمی: ریال · مساحت: {fa(amounts.squareMetres, 1)} متر مربع
        </p>
        {draft && (
          <p
            className="border-r-4 border-amber-500 bg-amber-50 p-3 text-sm text-amber-950"
            role="status"
          >
            PDF و چاپ به‌صورت پیش‌نویس فعال است. این پیش‌نویس شامل {fa(frozenQuote.missing.length)}{' '}
            قلم بدون قیمت و {fa(frozenQuote.issues.length)} مورد نیازمند بررسی متره است؛ مبلغ یا
            رابطهٔ نامشخص حدس زده نمی‌شود.
          </p>
        )}
        {!ready && (
          <p className="text-sm text-destructive" role="status">
            {amounts.squareMetres <= 0
              ? "برای تهیهٔ پیش‌نویس، ابعاد معتبر وارد کنید."
              : !hasInvoiceContent
                ? "برای تهیهٔ پیش‌نویس، دست‌کم یک گروه کالا انتخاب کنید یا یک آیتم دستی با مبلغ اضافه کنید."
                : !customer.trim()
                  ? "نام کارفرما را وارد کنید."
                  : draftLoading
                    ? "در حال آماده‌سازی پیش‌فاکتور…"
                    : "شمارهٔ پیش‌فاکتور هنوز از سرور دریافت نشده است."}
          </p>
        )}
        {error && (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-card p-4">
          {modelUrl && (
            <a
              href={modelUrl}
              target="_blank"
              rel="noreferrer"
              aria-label="بازکردن مدل سه‌بعدی در صفحهٔ جدید"
            >
              <QRCodeSVG value={modelUrl} size={112} level="M" marginSize={2} />
            </a>
          )}
          <div className="min-w-0 flex-1 space-y-2">
            <h3 className="font-semibold">نمای سه‌بعدی قابل‌مشاهده با موبایل</h3>
            <p className="text-xs text-muted-foreground">
              لینک یا QR را برای کارفرما بفرستید؛ کارفرما با واردکردن شماره موبایلی که در فرم بالا
              ثبت شده مدل را در مرورگر می‌بیند و نصب برنامه لازم نیست.
            </p>
            {!normalizedMobile && (
              <p className="text-xs font-semibold text-amber-700">
                برای فعال‌شدن دسترسی کارفرما، شماره موبایل کارفرما را در فرم بالا وارد کنید.
              </p>
            )}
            {modelUrl && (
              <a
                className="block break-all text-xs text-primary underline"
                href={modelUrl}
                target="_blank"
                rel="noreferrer"
              >
                {modelUrl}
              </a>
            )}
            {modelUrl && (
              <Button type="button" variant="outline" onClick={shareModel}>
                <Share2 />
                اشتراک‌گذاری لینک
              </Button>
            )}
            {shareStatus && (
              <p className="text-xs text-muted-foreground" role="status">
                {shareStatus}
              </p>
            )}
            {modelUrl && ["localhost", "127.0.0.1", "::1"].includes(new URL(modelUrl).hostname) && (
              <p className="text-xs font-semibold text-amber-700">
                این پیش‌نمایش روی localhost است و فقط در همین دستگاه باز می‌شود؛ برای فرستادن به
                کارفرما، برنامه باید روی دامنهٔ عمومی منتشر شود.
              </p>
            )}
          </div>
        </div>
        <details className="border-y border-border py-3">
          <summary className="cursor-pointer text-sm font-semibold">
            توضیحات اقلام پیش‌فاکتور
          </summary>
          <div className="mt-3 space-y-3">
            <p className="text-xs text-muted-foreground">
              نام اقلام هر گروه به‌ترتیب از متره ساخته می‌شود؛ مقدار و وزن در توضیحات درج نمی‌شود.
              متن را می‌توانید ویرایش کنید؛ تغییرات خودکار روی سرور برای حساب شما ذخیره می‌شود.
            </p>
            {amounts.rows.map((row) => (
              <div key={row.id} className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">{row.title}</span>
                </div>
                <textarea
                  rows={3}
                  className="w-full rounded-md border border-input bg-background p-3"
                  value={descriptionFor(row)}
                  placeholder="برای این گروه قلم متره‌شده‌ای ثبت نشده است."
                  onChange={(e) =>
                    setDescriptions((previous) => ({
                      ...previous,
                      [row.id]: { source: row.description, value: e.target.value },
                    }))
                  }
                />
              </div>
            ))}
          </div>
        </details>
        <details className="border-y border-border py-3">
          <summary className="cursor-pointer text-sm font-semibold">شرایط پیش‌فاکتور</summary>
          <div className="mt-3 space-y-3">
            <p className="text-xs text-muted-foreground">
              این موارد در صفحهٔ شرایط پیش‌فاکتور چاپ یا ذخیره می‌شوند و روی سرور نگه داشته می‌شوند.
            </p>
            {conditions.map((text, index) => (
              <label key={index} className="block space-y-1 text-sm">
                <span>شرط {fa(index + 1)}</span>
                <textarea
                  rows={2}
                  className="w-full rounded-md border border-input bg-background p-3"
                  value={text}
                  onChange={(e) =>
                    setConditions((previous) =>
                      previous.map((condition, i) => (i === index ? e.target.value : condition)),
                    )
                  }
                />
              </label>
            ))}
          </div>
        </details>
      </div>
      <div className="invoice-preview" ref={pages}>
        {[0, 1, 2].map((page) => (
          <article
            className="invoice-page"
            key={page}
            aria-label={`صفحه ${fa(page + 1)} پیش‌فاکتور`}
          >
            <img
              className="invoice-letterhead"
              src={letterhead.url}
              alt="کیان کشت یاران توس — شرکت طراحی، ساخت و نصب سازه‌های گلخانه‌ای و شیدهاوس"
            />
            <img className="invoice-watermark" src={watermark.url} alt="" />
            <div className="invoice-body">
              {page === 0 ? (
                <>
                  <div className="invoice-meta">
                    <div>
                      شماره: {number || "—"}
                      <br />
                      تاریخ: {date ? formatPersianDate(date) : "—"}
                      <br />
                      پیوست: {modelUrl ? "QR نمای سه‌بعدی" : "ندارد"}
                    </div>
                    <p>بسمه تعالی</p>
                  </div>
                  <h3 className="invoice-title">
                    پیشنهاد قیمت سازه {p.structure === "spanish" ? "گاتیک اسپانیا" : "ایرانی"}
                  </h3>
                  <div className="invoice-customer">
                    نام کارفرما: {customer || "—"}
                    {normalizedMobile ? ` · موبایل: ${normalizedMobile}` : ""}
                  </div>
                  <table className="invoice-specs">
                    <thead>
                      <tr>
                        <th>متراژ (متر مربع)</th>
                        <th>تا ناودان (متر)</th>
                        <th>عرض دهانه (متر)</th>
                        <th>تعداد دهانه</th>
                        <th>طول کل (متر)</th>
                        <th>عرض کل (متر)</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        {[
                          amounts.squareMetres,
                          p.columnHeight,
                          p.width,
                          p.spans,
                          totalLength(p),
                          p.spans * p.width,
                        ].map((v, i) => (
                          <td key={i}>{fa(v, 1)}</td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                  {hasCorridor(p) && (
                    <p className="invoice-payment">
                      کوریدور تک‌دهانه: {fa(p.spans * p.width, 2)} × {fa(corridorWidth(p), 2)} متر ·
                      پنجره سقفی {corridorDoubleWindow(p.length) ? "دوطرفه" : "یک‌طرفه"} · دو سازهٔ{" "}
                      {fa(p.length / 2, 2)} متری، هرکدام {fa(p.spans)} دهانه
                    </p>
                  )}
                  <p className="invoice-payment">
                    سازه و متعلقات اعلام نیاز شده · پرداخت: {payment} · واحد پول: ریال
                  </p>
                  <p className="invoice-payment">محصول مورد کشت: {intendedCrop || "—"}</p>
                  <p className="invoice-payment">
                    محدوده پروژه: {formatProjectArea(projectLocation)}
                  </p>
                  {renderTable(0, 1, invoiceRows.length <= 1)}
                </>
              ) : page === 1 ? (
                renderTable(1, invoiceRows.length, true)
              ) : (
                <>
                  <ul className="invoice-conditions">
                    {conditions.map((text, index) => (
                      <li key={index} className="whitespace-pre-wrap">
                        {text}
                      </li>
                    ))}
                  </ul>
                  <div className="invoice-final-row">
                    {modelUrl && (
                      <div className="invoice-model-qr">
                        <QRCodeSVG value={modelUrl} size={140} level="M" marginSize={2} />
                        <p>مشاهدهٔ مدل سه‌بعدی گلخانه با دوربین موبایل</p>
                        <p>ورود با شماره موبایل ثبت‌شده روی پیش‌فاکتور</p>
                      </div>
                    )}
                    <div className="invoice-signature">
                      <p>با تشکر: شهاب الدین آهوئی</p>
                      {(showStamp || showSignature) && (
                        <div className="invoice-mark">
                          {showStamp && (
                            <img
                              className="invoice-mark-stamp"
                              src={stamp.url}
                              alt="مهر شرکت کیان‌کشت یاران توس"
                            />
                          )}
                          {showSignature && (
                            <img
                              className="invoice-mark-sign"
                              src={signature.url}
                              alt="امضای شهاب الدین آهوئی"
                            />
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
            <img
              className="invoice-footer"
              src={footer.url}
              alt="نشانی، تلفن و اطلاعات تماس شرکت کیان کشت یاران توس"
            />
          </article>
        ))}
        {(
          [
            ["پلان فونداسیون (نمای بالا)", <Plan p={p} gutterSlope={gutterSlope} />],
            ["نمای روبرو", <Front p={p} />],
            ["نمای کنار", <GreenhouseSide p={p} slope={gutterSlope} />],
            [
              "جانمایی گلخانه در زمین کارفرما",
              <SitePlan p={p} svgOnly gutterSlope={gutterSlope} />,
            ],
          ] as const
        ).map(([title, drawing]) => (
          <article className="invoice-page" key={title} aria-label={title}>
            <img className="invoice-letterhead" src={letterhead.url} alt="کیان کشت یاران توس" />
            <div className="invoice-body">
              <h3 className="invoice-title">{title}</h3>
              <div className="invoice-customer">
                نام کارفرما: {customer || "—"} · شماره: {number || "—"}
              </div>
              <div dir="ltr" style={{ marginTop: 12 }}>
                {drawing}
              </div>
            </div>
            <img className="invoice-footer" src={footer.url} alt="اطلاعات تماس شرکت" />
          </article>
        ))}
      </div>
    </section>
  );
}
