import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Download, FilePlus2, LoaderCircle, Plus, Printer, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/store/client";
import type { AppRole } from "@/integrations/supabase/roles";
import { amountInPersianWords } from "@/lib/invoice-words";
import { currentPersianYear, formatInvoiceNumber } from "@/lib/invoice-number";
import {
  formatPersianDate,
  normalizeDateDigits,
  parsePersianDate,
  todayPersianDate,
} from "@/lib/erp-operations";
import { usePortalAuth } from "./auth-context";

const LOGO_URL = "/proforma/kian-kesht-logo.png";
const SELLER_KEY = "kkyt-invoice-seller-v1";

const units = ["عدد", "متر", "متر مربع", "کیلوگرم", "دستگاه", "نفر-روز", "خدمات"] as const;
const payments = ["نقدی", "کارت به کارت", "حواله بانکی", "چک", "اعتباری"] as const;

const fa = (value: number, digits = 0) =>
  new Intl.NumberFormat("fa-IR", { maximumFractionDigits: digits }).format(value);

const amountOf = (value: string) => {
  const digits = normalizeDateDigits(value).replace(/[^\d]/g, "");
  return digits ? Number(digits) : 0;
};

type InvoiceKind = "official" | "informal";

type Party = {
  name: string;
  nationalId: string;
  economicCode: string;
  registration: string;
  postalCode: string;
  province: string;
  county: string;
  city: string;
  address: string;
  phone: string;
};

type LineItem = {
  id: string;
  code: string;
  title: string;
  quantity: string;
  unit: string;
  unitPrice: string;
  discount: string;
};

type InvoiceItem = {
  code: string;
  title: string;
  quantity: number;
  unit: string;
  unit_price: number;
  discount: number;
};

type InvoiceRecord = {
  id: string;
  kind: InvoiceKind;
  number: string;
  invoice_date: string;
  project_id: string | null;
  seller: Party;
  buyer: Party;
  items: InvoiceItem[];
  discount: number;
  vat_rate: number;
  subtotal: number;
  vat_amount: number;
  total: number;
  payment: string;
  description: string;
  created_by?: string | null;
  created_at?: string;
};

type ProjectRef = { id: string; name: string; customer_name: string; phone?: string };

const emptyParty = (): Party => ({
  name: "",
  nationalId: "",
  economicCode: "",
  registration: "",
  postalCode: "",
  province: "",
  county: "",
  city: "",
  address: "",
  phone: "",
});

const defaultSeller = (): Party => ({ ...emptyParty(), name: "کیان کشت یاران توس" });

const newLine = (): LineItem => ({
  id: typeof crypto !== "undefined" ? crypto.randomUUID() : String(Math.random()),
  code: "",
  title: "",
  quantity: "1",
  unit: "عدد",
  unitPrice: "",
  discount: "",
});

const newInvoiceNumber = (records: InvoiceRecord[]) => {
  try {
    const year = currentPersianYear();
    const pattern = new RegExp(`^KKYT-${year}-(\\d{1,6})$`);
    const max = records.reduce((current, record) => {
      const match = pattern.exec(record.number.trim());
      return match ? Math.max(current, Number(match[1])) : current;
    }, 0);
    return formatInvoiceNumber(year, max + 1);
  } catch {
    return "";
  }
};

function chunk<T>(list: T[], size: number): T[][] {
  if (list.length === 0) return [[]];
  const pages: T[][] = [];
  for (let index = 0; index < list.length; index += size) {
    pages.push(list.slice(index, index + size));
  }
  return pages;
}

/** مبالغ هر ردیف صورتحساب رسمی: مبلغ کل، تخفیف، پس از تخفیف، مالیات و جمع نهایی. */
function lineTotals(item: InvoiceItem, rate: number) {
  const gross = Math.round(item.quantity * item.unit_price);
  const discount = Math.min(item.discount, gross);
  const net = gross - discount;
  const tax = Math.round((net * rate) / 100);
  return { gross, discount, net, tax, grand: net + tax };
}

function Field({
  label,
  className = "",
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={`space-y-1 text-xs ${className}`}>
      <span className="text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

function PartyFields({
  title,
  value,
  onChange,
}: {
  title: string;
  value: Party;
  onChange: (key: keyof Party, next: string) => void;
}) {
  return (
    <section className="space-y-2 border-t pt-3">
      <h3 className="text-sm font-bold">{title}</h3>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="نام شخص حقیقی / حقوقی" className="sm:col-span-2">
          <Input value={value.name} onChange={(event) => onChange("name", event.target.value)} />
        </Field>
        <Field label="شناسه ملی / شماره ملی">
          <Input
            dir="ltr"
            inputMode="numeric"
            value={value.nationalId}
            onChange={(event) => onChange("nationalId", event.target.value)}
          />
        </Field>
        <Field label="کد اقتصادی">
          <Input
            dir="ltr"
            inputMode="numeric"
            value={value.economicCode}
            onChange={(event) => onChange("economicCode", event.target.value)}
          />
        </Field>
        <Field label="شماره ثبت">
          <Input
            dir="ltr"
            inputMode="numeric"
            value={value.registration}
            onChange={(event) => onChange("registration", event.target.value)}
          />
        </Field>
        <Field label="کد پستی ۱۰ رقمی">
          <Input
            dir="ltr"
            inputMode="numeric"
            value={value.postalCode}
            onChange={(event) => onChange("postalCode", event.target.value)}
          />
        </Field>
        <Field label="استان">
          <Input
            value={value.province}
            onChange={(event) => onChange("province", event.target.value)}
          />
        </Field>
        <Field label="شهرستان">
          <Input
            value={value.county}
            onChange={(event) => onChange("county", event.target.value)}
          />
        </Field>
        <Field label="شهر">
          <Input value={value.city} onChange={(event) => onChange("city", event.target.value)} />
        </Field>
        <Field label="شماره تلفن / نمابر">
          <Input
            dir="ltr"
            inputMode="tel"
            value={value.phone}
            onChange={(event) => onChange("phone", event.target.value)}
          />
        </Field>
        <Field label="نشانی" className="sm:col-span-2 lg:col-span-3">
          <Input
            value={value.address}
            onChange={(event) => onChange("address", event.target.value)}
          />
        </Field>
      </div>
    </section>
  );
}

/** بلوک مشخصات فروشنده/خریدار، مطابق فرم صورتحساب فروش کالا و خدمات. */
function PartyBlock({ title, party }: { title: string; party: Party }) {
  return (
    <section className="off-party">
      <h3 className="off-party-head">{title}</h3>
      <div className="off-party-body">
        <p>
          <b>نام شخص حقیقی / حقوقی:</b> {party.name}
        </p>
        <p>
          <b>شماره اقتصادی:</b> {party.economicCode}
        </p>
        <p>
          <b>شماره ثبت / شماره ملی:</b> {party.registration || party.nationalId}
        </p>
        <p>
          <b>نشانی کامل: استان:</b> {party.province}
        </p>
        <p>
          <b>شهرستان:</b> {party.county}
        </p>
        <p>
          <b>کد پستی ۱۰ رقمی:</b> {party.postalCode}
        </p>
        <p>
          <b>شهر:</b> {party.city}
        </p>
        <p>
          <b>شماره تلفن / نمابر:</b> {party.phone}
        </p>
        <p className="off-party-wide">
          <b>نشانی:</b> {party.address}
        </p>
      </div>
    </section>
  );
}

export function InvoiceModule({
  role,
  projects,
  projectId: initialProjectId = "",
}: {
  role: AppRole;
  projects: ProjectRef[];
  projectId?: string;
}) {
  const auth = usePortalAuth();
  const canWrite = role === "admin" || role === "sales" || role === "accountant";
  const [kind, setKind] = useState<InvoiceKind>("official");
  const [number, setNumber] = useState("");
  const [date, setDate] = useState(() => todayPersianDate());
  const [projectId, setProjectId] = useState(initialProjectId);
  const [payment, setPayment] = useState<string>(payments[0]);
  const [description, setDescription] = useState("");
  const [discount, setDiscount] = useState("");
  const [vatRate, setVatRate] = useState("10");
  const [seller, setSeller] = useState<Party>(defaultSeller);
  const [buyer, setBuyer] = useState<Party>(emptyParty);
  const [items, setItems] = useState<LineItem[]>(() => [newLine()]);
  const [saved, setSaved] = useState<InvoiceRecord[]>([]);
  const [suggestion, setSuggestion] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [busy, setBusy] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [printHost, setPrintHost] = useState<HTMLElement | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(SELLER_KEY);
      if (raw) setSeller({ ...defaultSeller(), ...(JSON.parse(raw) as Partial<Party>) });
    } catch (cause) {
      console.error("Unable to restore the stored seller identity.", cause);
    }
  }, []);

  useEffect(() => {
    const host = document.createElement("div");
    host.className = "invoice-print-root";
    document.body.appendChild(host);
    setPrintHost(host);
    return () => {
      host.remove();
      setPrintHost(null);
    };
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      const { data, error: loadError } = await supabase
        .from("sales_invoices")
        .select("*")
        .order("created_at", { ascending: false });
      if (!active) return;
      if (loadError) {
        console.error("Unable to load issued invoices.", loadError);
        setStatus("سوابق فاکتورها بارگیری نشد؛ پس از انتشار نسخهٔ جدید دوباره تلاش کنید.");
        return;
      }
      const rows = (data as unknown as InvoiceRecord[]) ?? [];
      setSaved(rows);
      setSuggestion(newInvoiceNumber(rows));
    })();
    return () => {
      active = false;
    };
  }, []);

  const changeSeller = (key: keyof Party, next: string) => {
    setSeller((previous) => {
      const updated = { ...previous, [key]: next };
      try {
        window.localStorage.setItem(SELLER_KEY, JSON.stringify(updated));
      } catch (cause) {
        console.error("Unable to store the seller identity.", cause);
      }
      return updated;
    });
  };

  const changeBuyer = (key: keyof Party, next: string) =>
    setBuyer((previous) => ({ ...previous, [key]: next }));

  const chooseProject = (id: string) => {
    setProjectId(id);
    const project = projects.find((item) => item.id === id);
    if (!project) return;
    setBuyer((previous) => ({
      ...previous,
      name: previous.name.trim() ? previous.name : project.customer_name,
      phone: previous.phone.trim() ? previous.phone : (project.phone ?? ""),
    }));
  };

  const prepared = useMemo(
    () =>
      items.map<InvoiceItem>((item) => ({
        code: item.code.trim(),
        title: item.title.trim(),
        quantity: amountOf(item.quantity),
        unit: item.unit,
        unit_price: amountOf(item.unitPrice),
        discount: amountOf(item.discount),
      })),
    [items],
  );
  const filled = prepared.filter((item) => item.title.length > 0);
  const vatRateValue = Math.max(0, Math.min(100, Number(vatRate) || 0));
  const rate = kind === "official" ? vatRateValue : 0;
  const figures = prepared.map((item) => lineTotals(item, rate));
  const grossTotal = figures.reduce((sum, line) => sum + line.gross, 0);
  const lineDiscountTotal = figures.reduce((sum, line) => sum + line.discount, 0);
  const lineTaxTotal = figures.reduce((sum, line) => sum + line.tax, 0);
  const netTotal = grossTotal - lineDiscountTotal;
  const globalDiscount = Math.min(amountOf(discount), grossTotal);
  const subtotal = grossTotal;
  const discountValue = kind === "official" ? lineDiscountTotal : globalDiscount;
  const vatAmount = kind === "official" ? lineTaxTotal : 0;
  const total = kind === "official" ? netTotal + lineTaxTotal : grossTotal - globalDiscount;
  const isoTarget = parsePersianDate(date);
  const ready = filled.length > 0 && number.trim().length > 0 && isoTarget !== null;
  const missingLegal =
    kind === "official" &&
    (!seller.nationalId.trim() || !seller.economicCode.trim() || !buyer.nationalId.trim());
  const rowsPerPage = kind === "official" ? 12 : 16;
  const pages = chunk(filled, rowsPerPage);

  const changeItem = (id: string, key: keyof LineItem, next: string) => {
    setItems((previous) =>
      previous.map((item) => (item.id === id ? { ...item, [key]: next } : item)),
    );
  };

  const resetForm = () => {
    setSelectedId("");
    setNumber("");
    setDate(todayPersianDate());
    setBuyer(emptyParty());
    setItems([newLine()]);
    setDiscount("");
    setVatRate("10");
    setPayment(payments[0]);
    setDescription("");
    setError("");
    setStatus("");
  };

  const openRecord = (record: InvoiceRecord) => {
    setSelectedId(record.id);
    setKind(record.kind);
    setNumber(record.number);
    setDate(formatPersianDate(record.invoice_date) || todayPersianDate());
    setProjectId(record.project_id ?? "");
    setSeller({ ...defaultSeller(), ...record.seller });
    setBuyer({ ...emptyParty(), ...record.buyer });
    setItems(
      record.items.length > 0
        ? record.items.map((item) => ({
            id: typeof crypto !== "undefined" ? crypto.randomUUID() : String(Math.random()),
            code: item.code ?? "",
            title: item.title,
            quantity: String(item.quantity),
            unit: item.unit,
            unitPrice: String(item.unit_price),
            discount: item.discount ? String(item.discount) : "",
          }))
        : [newLine()],
    );
    setDiscount(record.discount ? String(record.discount) : "");
    setVatRate(String(record.vat_rate ?? 10));
    setPayment(record.payment || payments[0]);
    setDescription(record.description ?? "");
    setStatus("");
    setError("");
  };

  const save = async () => {
    setError("");
    setStatus("");
    if (!canWrite) return setError("صدور فاکتور برای نقش شما مجاز نیست.");
    if (!number.trim()) return setError("شمارهٔ فاکتور را وارد کنید.");
    if (!isoTarget) return setError("تاریخ فاکتور معتبر نیست؛ قالب درست مانند ۱۴۰۵/۰۸/۲۲ است.");
    if (!buyer.name.trim()) return setError("نام خریدار را وارد کنید.");
    if (filled.length === 0) return setError("دست‌کم یک قلم با شرح و مبلغ معتبر ثبت کنید.");
    const payload = {
      kind,
      number: number.trim(),
      invoice_date: isoTarget,
      project_id: projectId || null,
      seller,
      buyer,
      items: filled,
      discount: discountValue,
      vat_rate: rate,
      subtotal,
      vat_amount: vatAmount,
      total,
      payment,
      description: description.trim(),
      created_by: auth?.userId ?? null,
      created_at: new Date().toISOString(),
    };
    const { created_at: _createdAt, created_by: _createdBy, ...updates } = payload;
    setBusy(true);
    const { data, error: insertError } = selectedId
      ? await supabase.from("sales_invoices").update(updates).eq("id", selectedId).select().single()
      : await supabase.from("sales_invoices").insert(payload).select().single();
    setBusy(false);
    if (insertError) {
      console.error("Unable to issue an invoice.", insertError);
      return setError("ثبت فاکتور انجام نشد؛ دسترسی و شمارهٔ تکراری را بررسی کنید.");
    }
    const raw = Array.isArray(data) ? data[0] : data;
    const record = raw && typeof raw === "object" ? (raw as InvoiceRecord) : null;
    if (record?.id) {
      setSaved((previous) => [
        record,
        ...previous.filter((item) => item.id !== record.id && item.id !== selectedId),
      ]);
      setSelectedId(record.id);
      setSuggestion(newInvoiceNumber([record, ...saved]));
    } else {
      const { data: refreshed } = await supabase
        .from("sales_invoices")
        .select("*")
        .order("created_at", { ascending: false });
      setSaved((refreshed as unknown as InvoiceRecord[]) ?? []);
    }
    setStatus(
      `فاکتور ${kind === "official" ? "رسمی" : "غیررسمی"} با شماره ${number.trim()} ${
        selectedId ? "به‌روزرسانی شد" : "ثبت شد"
      }.`,
    );
  };

  const remove = async (record: InvoiceRecord) => {
    if (!canWrite) return;
    if (!window.confirm(`فاکتور ${record.number} حذف شود؟`)) return;
    const { error: deleteError } = await supabase
      .from("sales_invoices")
      .delete()
      .eq("id", record.id);
    if (deleteError) return setError("حذف فاکتور انجام نشد.");
    setSaved((previous) => previous.filter((item) => item.id !== record.id));
    if (selectedId === record.id) resetForm();
    setStatus("فاکتور حذف شد.");
  };

  const print = () => {
    if (!ready) return setError("برای چاپ، شماره، تاریخ و دست‌کم یک قلم را کامل کنید.");
    setError("");
    // صورتحساب رسمی افقی چاپ می‌شود؛ قالب‌های عمودی همین سایت دست نمی‌خورند.
    let pageStyle: HTMLStyleElement | null = null;
    if (kind === "official") {
      pageStyle = document.createElement("style");
      pageStyle.textContent = "@page { size: A4 landscape; margin: 0; }";
      document.head.appendChild(pageStyle);
    }
    document.body.classList.add("print-invoice");
    window.print();
    setTimeout(() => {
      document.body.classList.remove("print-invoice");
      pageStyle?.remove();
    }, 500);
  };

  const exportPdf = async () => {
    const root = previewRef.current;
    if (!root) return;
    if (!ready) return setError("برای دریافت PDF، شماره، تاریخ و دست‌کم یک قلم را کامل کنید.");
    setBusy(true);
    setPdfBusy(true);
    setError("");
    try {
      await document.fonts.ready;
      const [{ toPng }, { jsPDF }] = await Promise.all([import("html-to-image"), import("jspdf")]);
      const elements = Array.from(root.querySelectorAll<HTMLElement>(".invoice-page"));
      if (elements.length === 0) throw new Error("No invoice pages");
      const landscape = kind === "official";
      const sheetWidth = landscape ? 1123 : 794;
      const sheetHeight = landscape ? 794 : 1123;
      const pdf = new jsPDF({
        orientation: landscape ? "landscape" : "portrait",
        unit: "mm",
        format: "a4",
        compress: true,
      });
      for (const [index, element] of elements.entries()) {
        await Promise.all(Array.from(element.querySelectorAll("img")).map((img) => img.decode()));
        const png = await toPng(element, {
          width: sheetWidth,
          height: sheetHeight,
          pixelRatio: 2,
          fontEmbedCSS: "",
          style: { zoom: "1", margin: "0", boxShadow: "none" },
        });
        if (index > 0) pdf.addPage();
        pdf.addImage(
          png,
          "PNG",
          0,
          0,
          landscape ? 297 : 210,
          landscape ? 210 : 297,
          undefined,
          "FAST",
        );
      }
      const safe = (text: string) => text.trim().replace(/[^\p{L}\p{N}]+/gu, "-") || "بدون-نام";
      pdf.save(
        `فاکتور-${kind === "official" ? "رسمی" : "غیررسمی"}-${safe(buyer.name)}-${safe(number)}.pdf`,
      );
    } catch (cause) {
      console.error("Unable to export the invoice PDF.", cause);
      setError(
        "دریافت PDF انجام نشد؛ دوباره تلاش کنید یا از گزینهٔ چاپ، ذخیره به‌صورت PDF را بزنید.",
      );
    } finally {
      setPdfBusy(false);
      setBusy(false);
    }
  };

  /** جدول اقلام فاکتور غیررسمی (قالب تأییدشدهٔ فعلی؛ تغییر نکرده است). */
  const informalItemsTable = (pageItems: InvoiceItem[], pageIndex: number, lastPage: boolean) => (
    <table className="tax-items">
      <colgroup>
        <col style={{ width: "5%" }} />
        <col style={{ width: "45%" }} />
        <col style={{ width: "9%" }} />
        <col style={{ width: "10%" }} />
        <col style={{ width: "15%" }} />
        <col style={{ width: "16%" }} />
      </colgroup>
      <thead>
        <tr>
          <th>ردیف</th>
          <th>شرح کالا یا خدمات</th>
          <th>تعداد</th>
          <th>واحد</th>
          <th>مبلغ واحد (ریال)</th>
          <th>مبلغ کل (ریال)</th>
        </tr>
      </thead>
      <tbody>
        {pageItems.length === 0 && (
          <tr>
            <td>۱</td>
            <td className="tax-item-desc">—</td>
            <td>—</td>
            <td>—</td>
            <td>—</td>
            <td>—</td>
          </tr>
        )}
        {pageItems.map((item, index) => (
          <tr key={`${pageIndex}-${index}`}>
            <td>{fa(pageIndex * rowsPerPage + index + 1)}</td>
            <td className="tax-item-desc">{item.title}</td>
            <td>{fa(item.quantity, 2)}</td>
            <td>{item.unit}</td>
            <td>{fa(item.unit_price)}</td>
            <td>{fa(Math.round(item.quantity * item.unit_price))}</td>
          </tr>
        ))}
        {lastPage && (
          <tr className="tax-sum">
            <th colSpan={5}>جمع مبلغ اقلام</th>
            <td>{fa(subtotal)}</td>
          </tr>
        )}
      </tbody>
    </table>
  );

  const informalPage = (pageItems: InvoiceItem[], pageIndex: number) => {
    const last = pageIndex === pages.length - 1;
    return (
      <article
        key={`informal-${pageIndex}`}
        className="invoice-page tax-invoice tax-informal"
        aria-label={`صفحه ${fa(pageIndex + 1)} فاکتور غیررسمی`}
      >
        <div className="tax-informal-body">
          <div className="tax-informal-stripe" />
          <header className="tax-informal-head">
            <img src={LOGO_URL} alt="نشان کیان کشت یاران توس" />
            <div className="tax-informal-brand">
              <p>{seller.name || "کیان کشت یاران توس"}</p>
              <span>طراحی، ساخت و نصب سازه‌های گلخانه‌ای و شیدهاوس</span>
            </div>
            <div className="tax-informal-title">
              <p>فاکتور فروش</p>
              <span>غیررسمی</span>
            </div>
          </header>
          <div className="tax-informal-meta">
            <p>
              شماره: <b>{number || "—"}</b>
            </p>
            <p>
              تاریخ: <b>{date || "—"}</b>
            </p>
            <p>
              نحوهٔ پرداخت: <b>{payment || "—"}</b>
            </p>
            <p>
              صفحهٔ {fa(pageIndex + 1)} از {fa(pages.length)}
            </p>
          </div>
          {pageIndex === 0 && (
            <div className="tax-informal-parties">
              <div className="tax-informal-card">
                <p className="tax-informal-card-title">خریدار</p>
                <p>{buyer.name || "—"}</p>
                {buyer.phone && <p>تلفن: {buyer.phone}</p>}
                {buyer.address && <p>نشانی: {buyer.address}</p>}
              </div>
              <div className="tax-informal-card">
                <p className="tax-informal-card-title">فروشنده</p>
                <p>{seller.name || "—"}</p>
                {seller.phone && <p>تلفن: {seller.phone}</p>}
                {seller.address && <p>نشانی: {seller.address}</p>}
              </div>
            </div>
          )}
          {informalItemsTable(pageItems, pageIndex, last)}
          {last && (
            <>
              <table className="tax-totals tax-totals-informal">
                <tbody>
                  <tr>
                    <td>جمع اقلام</td>
                    <td>{fa(subtotal)}</td>
                  </tr>
                  <tr>
                    <td>تخفیف</td>
                    <td>{discountValue ? fa(discountValue) : "—"}</td>
                  </tr>
                  <tr className="tax-grand">
                    <td>مبلغ نهایی</td>
                    <td>{fa(total)} ریال</td>
                  </tr>
                </tbody>
              </table>
              <p className="tax-words tax-words-informal">
                مبلغ به حروف: {amountInPersianWords(total)}
              </p>
              {description.trim() && (
                <p className="tax-terms tax-terms-informal whitespace-pre-wrap">
                  توضیحات: {description.trim()}
                </p>
              )}
              <div className="tax-informal-sign">
                <p>امضای فروشنده</p>
                <span>{seller.name || "—"}</span>
              </div>
              <p className="tax-informal-note">
                این فاکتور غیررسمی است و تنها برای تسویه‌حساب میان طرفین صادر شده؛ فاقد ارزش مالیاتی
                است.
              </p>
            </>
          )}
        </div>
        <div className="tax-informal-footer">
          {[
            seller.address,
            seller.phone && `تلفن: ${seller.phone}`,
            seller.postalCode && `کد پستی: ${seller.postalCode}`,
          ]
            .filter(Boolean)
            .join(" · ") || "کیان کشت یاران توس"}
        </div>
      </article>
    );
  };

  const officialItemsTable = (pageItems: InvoiceItem[], pageIndex: number, lastPage: boolean) => {
    const rows: (InvoiceItem | null)[] = [...pageItems];
    while (rows.length < 6) rows.push(null);
    return (
      <table className="off-items">
        <colgroup>
          <col style={{ width: "4.5%" }} />
          <col style={{ width: "10%" }} />
          <col style={{ width: "25%" }} />
          <col style={{ width: "6.5%" }} />
          <col style={{ width: "8%" }} />
          <col style={{ width: "8.5%" }} />
          <col style={{ width: "9%" }} />
          <col style={{ width: "7%" }} />
          <col style={{ width: "9%" }} />
          <col style={{ width: "9%" }} />
          <col style={{ width: "12%" }} />
        </colgroup>
        <thead>
          <tr className="off-col-numbers">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((column) => (
              <th key={column}>{fa(column)}</th>
            ))}
          </tr>
          <tr className="off-col-labels">
            <th>ردیف</th>
            <th>کد کالا</th>
            <th>شرح کالا یا خدمات</th>
            <th>تعداد / مقدار</th>
            <th>واحد اندازه‌گیری</th>
            <th>مبلغ واحد (ریال)</th>
            <th>مبلغ کل (ریال)</th>
            <th>تخفیف</th>
            <th>مبلغ کل پس از تخفیف (ریال)</th>
            <th>جمع مالیات و عوارض</th>
            <th>جمع مبلغ کل به علاوه جمع مالیات و عوارض (ریال)</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((item, index) => {
            if (!item) {
              return (
                <tr key={`empty-${index}`}>
                  {Array.from({ length: 11 }).map((_, cell) => (
                    <td key={cell}>&nbsp;</td>
                  ))}
                </tr>
              );
            }
            const line = lineTotals(item, rate);
            return (
              <tr key={`${pageIndex}-${index}`}>
                <td>{fa(pageIndex * rowsPerPage + index + 1)}</td>
                <td>{item.code}</td>
                <td className="off-desc">{item.title}</td>
                <td>{fa(item.quantity, 2)}</td>
                <td>{item.unit}</td>
                <td>{fa(item.unit_price)}</td>
                <td>{fa(line.gross)}</td>
                <td>{line.discount ? fa(line.discount) : "—"}</td>
                <td>{fa(line.net)}</td>
                <td>{line.tax ? fa(line.tax) : "—"}</td>
                <td>{fa(line.grand)}</td>
              </tr>
            );
          })}
          {lastPage && (
            <tr className="off-total-row">
              <td colSpan={9}>جمع کل</td>
              <td>{lineTaxTotal ? fa(lineTaxTotal) : "—"}</td>
              <td>{fa(total)}</td>
            </tr>
          )}
        </tbody>
      </table>
    );
  };

  const officialPage = (pageItems: InvoiceItem[], pageIndex: number) => {
    const last = pageIndex === pages.length - 1;
    return (
      <article
        key={`official-${pageIndex}`}
        className="invoice-page off-invoice"
        aria-label={`صفحه ${fa(pageIndex + 1)} صورتحساب فروش کالا و خدمات`}
      >
        <div className="off-sheet">
          <header className="off-head">
            <h2 className="off-title">صورتحساب فروش کالا و خدمات</h2>
            <div className="off-ident">
              <div className="off-ident-row">
                <label>شماره سریال:</label>
                <span className="off-box">{number}</span>
              </div>
              <div className="off-ident-row">
                <label>تاریخ:</label>
                <span className="off-box off-box-date">{date}</span>
              </div>
            </div>
          </header>

          {pageIndex === 0 ? (
            <>
              <PartyBlock title="مشخصات فروشنده" party={seller} />
              <PartyBlock title="مشخصات خریدار" party={buyer} />
            </>
          ) : (
            <p className="off-continuation">
              ادامهٔ اقلام صورتحساب شمارهٔ {number || "—"} · تاریخ {date || "—"}
            </p>
          )}

          <section className="off-items-block">
            <h3 className="off-items-band">مشخصات کالا یا خدمات مورد معامله</h3>
            {officialItemsTable(pageItems, pageIndex, last)}
          </section>

          {last && (
            <div className="off-footer">
              <div className="off-conditions">
                <div className="off-cond-row">
                  <span className="off-cond-label">شرایط و نحوهٔ فروش:</span>
                  <span className="off-check">{payment === "نقدی" ? "☒" : "☐"} نقدی</span>
                  <span className="off-check">{payment !== "نقدی" ? "☒" : "☐"} غیر نقدی</span>
                </div>
                <div className="off-cond-row">
                  <span className="off-cond-label">توضیحات:</span>
                  <span className="off-dotted">{description}</span>
                </div>
              </div>

              <div className="off-signs">
                <div className="off-sign off-sign-seller">مهر و امضاء فروشنده</div>
                <div className="off-sign off-sign-buyer">مهر و امضاء خریدار</div>
              </div>
            </div>
          )}
        </div>
      </article>
    );
  };

  const renderedPages = pages.map((pageItems, index) =>
    kind === "official" ? officialPage(pageItems, index) : informalPage(pageItems, index),
  );

  return (
    <div className="space-y-4" dir="rtl">
      {printHost &&
        createPortal(<div className="invoice-print-root">{renderedPages}</div>, printHost)}

      <div className="grid gap-2 sm:grid-cols-2">
        {(
          [
            {
              value: "official",
              title: "فاکتور رسمی",
              body: "صورتحساب فروش کالا و خدمات با فرم رسمی: مشخصات قانونی فروشنده و خریدار، جدول ۱۱ ستونی اقلام و مالیات بر ارزش افزوده.",
            },
            {
              value: "informal",
              title: "فاکتور غیررسمی",
              body: "فاکتور سادهٔ فروش برای خریدار؛ بدون مشخصات مالیاتی، سریال سازمانی و ارزش افزوده.",
            },
          ] as const
        ).map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={kind === option.value}
            onClick={() => setKind(option.value)}
            className={`rounded-xl border p-3 text-right transition ${
              kind === option.value
                ? "border-primary bg-primary/5 ring-1 ring-primary"
                : "bg-card hover:bg-muted"
            }`}
          >
            <p className="font-bold">{option.title}</p>
            <p className="mt-1 text-[11px] leading-5 text-muted-foreground">{option.body}</p>
          </button>
        ))}
      </div>

      <div className="space-y-3 rounded-xl border bg-card p-3">
        <section className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="شمارهٔ فاکتور / سریال">
            <div className="flex gap-1">
              <Input
                dir="ltr"
                value={number}
                onChange={(event) => setNumber(event.target.value)}
                placeholder={suggestion || "KKYT-1405-0001"}
              />
              {suggestion && number !== suggestion && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setNumber(suggestion)}
                >
                  بعدی
                </Button>
              )}
            </div>
          </Field>
          <Field label="تاریخ (شمسی)">
            <Input
              inputMode="numeric"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              placeholder="۱۴۰۵/۰۸/۲۲"
            />
          </Field>
          <Field label="پروژه / پرونده">
            <select
              value={projectId}
              onChange={(event) => chooseProject(event.target.value)}
              className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm"
            >
              <option value="">بدون پروژه</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name} · {project.customer_name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="شرایط و نحوهٔ فروش">
            <select
              value={payment}
              onChange={(event) => setPayment(event.target.value)}
              className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm"
            >
              {payments.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </Field>
        </section>

        <PartyFields title="مشخصات فروشنده" value={seller} onChange={changeSeller} />
        <p className="text-[11px] text-muted-foreground">
          مشخصات قانونی فروشنده یک‌بار وارد و در همین مرورگر ذخیره می‌شود و روی فاکتورهای بعدی اعمال
          می‌گردد.
        </p>

        <PartyFields title="مشخصات خریدار" value={buyer} onChange={changeBuyer} />

        <section className="space-y-2 border-t pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold">اقلام فاکتور</h3>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setItems((previous) => [...previous, newLine()])}
            >
              <Plus className="size-4" /> افزودن ردیف
            </Button>
          </div>
          <div className="space-y-2">
            {items.map((item) => {
              const line = lineTotals(
                {
                  code: item.code,
                  title: item.title,
                  quantity: amountOf(item.quantity),
                  unit: item.unit,
                  unit_price: amountOf(item.unitPrice),
                  discount: amountOf(item.discount),
                },
                rate,
              );
              return (
                <div
                  key={item.id}
                  className="grid gap-2 rounded-lg border p-2 sm:grid-cols-2 lg:grid-cols-12"
                >
                  {kind === "official" && (
                    <Field label="کد کالا" className="lg:col-span-2">
                      <Input
                        dir="ltr"
                        value={item.code}
                        onChange={(event) => changeItem(item.id, "code", event.target.value)}
                      />
                    </Field>
                  )}
                  <Field
                    label="شرح کالا یا خدمات"
                    className={kind === "official" ? "lg:col-span-3" : "lg:col-span-4"}
                  >
                    <Input
                      value={item.title}
                      onChange={(event) => changeItem(item.id, "title", event.target.value)}
                    />
                  </Field>
                  <Field label="تعداد" className="lg:col-span-1">
                    <Input
                      inputMode="decimal"
                      value={item.quantity}
                      onChange={(event) => changeItem(item.id, "quantity", event.target.value)}
                    />
                  </Field>
                  <Field
                    label="واحد"
                    className={kind === "official" ? "lg:col-span-1" : "lg:col-span-2"}
                  >
                    <select
                      value={item.unit}
                      onChange={(event) => changeItem(item.id, "unit", event.target.value)}
                      className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm"
                    >
                      {units.map((unit) => (
                        <option key={unit} value={unit}>
                          {unit}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="مبلغ واحد (ریال)" className="lg:col-span-2">
                    <Input
                      inputMode="numeric"
                      value={item.unitPrice}
                      onChange={(event) => changeItem(item.id, "unitPrice", event.target.value)}
                    />
                  </Field>
                  {kind === "official" && (
                    <Field label="تخفیف ردیف (ریال)" className="lg:col-span-2">
                      <Input
                        inputMode="numeric"
                        value={item.discount}
                        onChange={(event) => changeItem(item.id, "discount", event.target.value)}
                      />
                    </Field>
                  )}
                  <div
                    className={`flex items-end justify-between gap-2 pb-1 ${
                      kind === "official" ? "lg:col-span-1" : "lg:col-span-3"
                    }`}
                  >
                    <p className="text-[11px] text-muted-foreground">
                      جمع:
                      <b className="mx-1 text-foreground">
                        {fa(kind === "official" ? line.net : line.gross)}
                      </b>
                      ریال
                    </p>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label="حذف ردیف"
                      disabled={items.length === 1}
                      onClick={() =>
                        setItems((previous) => previous.filter((row) => row.id !== item.id))
                      }
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="grid gap-2 border-t pt-3 sm:grid-cols-3">
          {kind === "official" ? (
            <div className="space-y-1 text-xs">
              <span className="text-muted-foreground">جمع تخفیف ردیف‌ها</span>
              <p className="flex h-10 items-center rounded-md border bg-muted px-2 text-sm">
                {fa(discountValue)} ریال
              </p>
            </div>
          ) : (
            <Field label="تخفیف (ریال)">
              <Input
                inputMode="numeric"
                value={discount}
                onChange={(event) => setDiscount(event.target.value)}
              />
            </Field>
          )}
          <Field label="نرخ مالیات بر ارزش افزوده (٪)">
            <Input
              inputMode="numeric"
              disabled={kind === "informal"}
              value={vatRate}
              onChange={(event) => setVatRate(event.target.value)}
            />
          </Field>
          <div className="space-y-1 text-xs">
            <span className="text-muted-foreground">جمع نهایی فاکتور</span>
            <p className="flex h-10 items-center rounded-md border bg-muted px-2 text-sm font-bold">
              {fa(total)} ریال
            </p>
          </div>
        </section>

        <Field label="توضیحات / شرایط پرداخت">
          <Input value={description} onChange={(event) => setDescription(event.target.value)} />
        </Field>

        <div className="flex flex-wrap items-center gap-2 border-t pt-3">
          {canWrite && (
            <Button type="button" onClick={() => void save()} disabled={busy}>
              <Save className="size-4" />
              {busy ? "در حال ثبت…" : selectedId ? "ذخیرهٔ تغییرات" : "ثبت فاکتور"}
            </Button>
          )}
          <Button type="button" variant="outline" onClick={print}>
            <Printer className="size-4" /> چاپ
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => void exportPdf()}
            disabled={pdfBusy}
          >
            {pdfBusy ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : (
              <Download className="size-4" />
            )}
            {pdfBusy ? "آماده‌سازی PDF" : "دانلود PDF"}
          </Button>
          <Button type="button" variant="ghost" onClick={resetForm}>
            <FilePlus2 className="size-4" /> فاکتور جدید
          </Button>
        </div>

        {missingLegal && (
          <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-2 text-[11px] leading-5 text-amber-900">
            برای فاکتور رسمی، شناسه ملی و کد اقتصادی فروشنده و شناسه ملی خریدار را کامل کنید.
          </p>
        )}
        {error && (
          <p
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/5 p-2 text-xs text-destructive"
          >
            {error}
          </p>
        )}
        {status && (
          <p role="status" className="rounded-lg border bg-secondary/50 p-2 text-xs">
            {status}
          </p>
        )}
      </div>

      {saved.length > 0 && (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-secondary/50 text-xs">
              <tr>
                {["شماره", "نوع", "تاریخ", "خریدار", "مبلغ (ریال)", ""].map((heading) => (
                  <th key={heading} className="p-2 text-right">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {saved.map((record) => (
                <tr
                  key={record.id}
                  className={`border-t ${selectedId === record.id ? "bg-muted/60" : ""}`}
                >
                  <td className="p-2 font-semibold" dir="ltr">
                    {record.number}
                  </td>
                  <td className="p-2">{record.kind === "official" ? "رسمی" : "غیررسمی"}</td>
                  <td className="p-2">{formatPersianDate(record.invoice_date)}</td>
                  <td className="p-2">{record.buyer?.name}</td>
                  <td className="p-2 font-semibold">{fa(Number(record.total))}</td>
                  <td className="flex gap-1 p-2">
                    <Button size="sm" variant="ghost" onClick={() => openRecord(record)}>
                      باز کردن
                    </Button>
                    {canWrite && (
                      <Button size="sm" variant="ghost" onClick={() => void remove(record)}>
                        حذف
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="invoice-preview" ref={previewRef}>
        {renderedPages}
      </div>
    </div>
  );
}
