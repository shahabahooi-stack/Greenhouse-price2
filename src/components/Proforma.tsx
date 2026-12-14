import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Download, Printer, LoaderCircle, Share2, CircleCheck } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { Button } from "@/components/ui/button";
import type { Inputs } from "@/lib/metrage";
import {
  hasCorridor,
  totalLength,
  corridorWidth,
  corridorDoubleWindow,
} from "@/lib/greenhouse-layout";
import { quoteProformaAmounts } from "@/lib/proforma";
import type { QuoteResult } from "@/lib/workbook-metrage";
import { companyConditions } from "@/lib/proforma-content";
import { sentProformaDraft, type SentProformaDraft } from "@/lib/sent-proformas";
import { formatProjectArea, type ProjectLocation } from "@/lib/site-location";
import { createModelShareUrl } from "@/lib/model-share";
import footer from "@/assets/proforma/footer.png.asset.json";
import letterhead from "@/assets/proforma/letterhead.png.asset.json";
import signature from "@/assets/proforma/signature.png.asset.json";
import watermark from "@/assets/proforma/watermark.jpg.asset.json";
import { Plan, Front } from "./GreenhouseDrawings";
import { GreenhouseSide } from "./GreenhouseSide";
import { SitePlan } from "./SitePlan";

const fa = (n: number, digits = 0) =>
  new Intl.NumberFormat("fa-IR", { maximumFractionDigits: digits }).format(n);

/** اندازهٔ صفحهٔ رسمی A4 در پیکسل، مطابق styles.css (`.invoice-page`). */
const INVOICE_PAGE_WIDTH = 794;
const INVOICE_PAGE_HEIGHT = 1123;

type ProformaTablePage = {
  /** بازهٔ ردیف‌های جدول در این صفحه */
  start: number;
  end: number;
  showTotal: boolean;
  showConditions: boolean;
  showHeader: boolean;
};

const svgPaintProperties = [
  "alignment-baseline",
  "background-color",
  "clip-path",
  "color",
  "direction",
  "display",
  "dominant-baseline",
  "fill",
  "fill-opacity",
  "fill-rule",
  "font-family",
  "font-size",
  "font-style",
  "font-weight",
  "letter-spacing",
  "marker-end",
  "marker-mid",
  "marker-start",
  "opacity",
  "paint-order",
  "shape-rendering",
  "stroke",
  "stroke-dasharray",
  "stroke-dashoffset",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-miterlimit",
  "stroke-opacity",
  "stroke-width",
  "text-anchor",
  "unicode-bidi",
  "vector-effect",
  "visibility",
  "word-spacing",
] as const;

function inlineDrawingSvgStyles(source: SVGSVGElement, target: SVGSVGElement) {
  const sourceNodes = [source, ...Array.from(source.querySelectorAll<SVGElement>("*"))];
  const targetNodes = [target, ...Array.from(target.querySelectorAll<SVGElement>("*"))];
  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = colorCanvas.height = 1;
  const colorContext = colorCanvas.getContext("2d", { willReadFrequently: true });
  const normalizedColors = new Map<string, string>();
  const normalizeColor = (value: string) => {
    if (!colorContext || !/^(?:oklch|oklab|color)\(/i.test(value)) return value;
    const cached = normalizedColors.get(value);
    if (cached) return cached;
    colorContext.clearRect(0, 0, 1, 1);
    colorContext.fillStyle = value;
    colorContext.fillRect(0, 0, 1, 1);
    const [red, green, blue, alpha] = colorContext.getImageData(0, 0, 1, 1).data;
    const normalized = `rgba(${red}, ${green}, ${blue}, ${(alpha ?? 255) / 255})`;
    normalizedColors.set(value, normalized);
    return normalized;
  };
  sourceNodes.forEach((sourceNode, index) => {
    const targetNode = targetNodes[index];
    if (!targetNode) return;
    const computed = getComputedStyle(sourceNode);
    for (const property of svgPaintProperties) {
      const value = computed.getPropertyValue(property);
      if (value) targetNode.style.setProperty(property, normalizeColor(value));
    }
  });
}

/** اندازه‌گیری صفحه‌بندی باید پیش از رنگ‌آمیزی انجام شود تا صفحهٔ اضافه پرش نکند. */
const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export function Proforma({
  p,
  quote,
  gutterSlope,
  projectLocation,
  intendedCrop,
  onMarkSent,
}: {
  p: Inputs;
  quote: QuoteResult;
  gutterSlope: number;
  projectLocation: ProjectLocation;
  intendedCrop: string;
  onMarkSent: (record: SentProformaDraft) => string | null;
}) {
  const [customer, setCustomer] = useState("");
  const [number, setNumber] = useState("");
  const [date, setDate] = useState("");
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
  const pages = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setDate(new Intl.DateTimeFormat("fa-IR-u-ca-persian").format(new Date()));
  }, []);
  useEffect(() => {
    try {
      setModelUrl(createModelShareUrl(window.location.origin, p, gutterSlope));
      setShareStatus("");
    } catch (cause) {
      console.error("Unable to create a shareable 3D model link.", cause);
      setModelUrl("");
      setShareStatus("ابعاد این پروژه خارج از محدودهٔ امن نمایش آنلاین سه‌بعدی است.");
    }
  }, [p, gutterSlope]);
  const amounts = useMemo(
    () => quoteProformaAmounts(quote, p.coveringMaterial),
    [quote, p.coveringMaterial],
  );
  const descriptionFor = (row: (typeof amounts.rows)[number]) => {
    const edited = descriptions[row.id];
    return edited?.source === row.description ? edited.value : row.description;
  };
  const incomplete = quote.missing.length > 0 || quote.issues.length > 0;
  const draft = incomplete || amounts.total <= 0;
  const ready =
    amounts.squareMetres > 0 &&
    quote.groups.length > 0 &&
    customer.trim().length > 0 &&
    number.trim().length > 0;

  /*
   * صفحه‌بندی پیش‌فاکتور بر اساس ارتفاع واقعی محتوا:
   * صفحهٔ اول با جدول پر می‌شود و «شرایط و امضا» با فاصلهٔ یک خط از آخرین ردیف جدول
   * روی همان صفحه می‌آید؛ فقط اگر فضای کافی نباشد به صفحهٔ بعد می‌رود.
   */
  const [tablePages, setTablePages] = useState<ProformaTablePage[] | null>(null);
  const layoutProbe = useRef<HTMLDivElement>(null);
  const [fontsReady, setFontsReady] = useState(0);
  useEffect(() => {
    let active = true;
    document.fonts?.ready.then(() => {
      if (active) setFontsReady((count) => count + 1);
    });
    return () => {
      active = false;
    };
  }, []);
  const layoutSignature = useMemo(
    () =>
      JSON.stringify({
        fontsReady,
        rows: amounts.rows.map((row) => [row.id, row.title, descriptionFor(row), row.rate, row.amount]),
        total: amounts.total,
        unitTotal: amounts.unitTotal,
        squareMetres: amounts.squareMetres,
        conditions,
        modelUrl,
        customer,
        number,
        date,
        payment,
        draft,
        intendedCrop,
        site: formatProjectArea(projectLocation),
        p,
        gutterSlope,
      }),
    [
      amounts,
      conditions,
      modelUrl,
      customer,
      number,
      date,
      payment,
      draft,
      intendedCrop,
      projectLocation,
      p,
      gutterSlope,
      descriptions,
      fontsReady,
    ],
  );
  useIsomorphicLayoutEffect(() => {
    const container = layoutProbe.current;
    if (!container) return;
    const page = container.querySelector<HTMLElement>(".invoice-page");
    const body = page?.querySelector<HTMLElement>(".invoice-body");
    const table = body?.querySelector<HTMLTableElement>("table.invoice-table");
    const letterheadImage = page?.querySelector<HTMLElement>(".invoice-letterhead");
    const footerImage = page?.querySelector<HTMLElement>(".invoice-footer");
    const conditionsList = body?.querySelector<HTMLElement>(".invoice-conditions");
    const finalRow = body?.querySelector<HTMLElement>(".invoice-final-row");
    if (!page || !body || !table || !letterheadImage || !footerImage || !conditionsList || !finalRow) {
      return;
    }
    const measure = (element: Element) => element.getBoundingClientRect();
    const scale = measure(page).width / INVOICE_PAGE_WIDTH || 1;
    const styles = getComputedStyle(body);
    const paddingTop = parseFloat(styles.paddingTop) || 0;
    const paddingBottom = parseFloat(styles.paddingBottom) || 0;
    const contentHeight =
      INVOICE_PAGE_HEIGHT * scale -
      measure(footerImage).height -
      measure(letterheadImage).height -
      paddingTop -
      paddingBottom;
    const tableRect = measure(table);
    const fixedHeight = tableRect.top - (measure(body).top + paddingTop);
    const headerRow = table.tHead?.rows[0];
    const headerHeight = headerRow ? measure(headerRow).height : 0;
    const tableBody = table.tBodies[0];
    const tableRows = tableBody ? Array.from(tableBody.rows) : [];
    const totalRow = tableRows.find((row) => row.classList.contains("invoice-sum"));
    const totalHeight = totalRow ? measure(totalRow).height : 0;
    const rowHeights = tableRows
      .filter((row) => !row.classList.contains("invoice-sum"))
      .map((row) => measure(row).height);
    const gapBeforeConditions = measure(conditionsList).top - tableRect.bottom;
    const conditionsHeight = measure(finalRow).bottom - measure(conditionsList).top;
    const safety = 4;
    const plan: ProformaTablePage[] = [];
    if (rowHeights.length === 0) {
      plan.push({ start: 0, end: 0, showTotal: true, showConditions: false, showHeader: true });
    } else {
      let index = 0;
      let onFirstPage = true;
      while (index < rowHeights.length) {
        const budget =
          (onFirstPage ? contentHeight - fixedHeight : contentHeight) - headerHeight - safety;
        let used = 0;
        let end = index;
        while (end < rowHeights.length) {
          const lastRow = end === rowHeights.length - 1;
          const rowHeight = rowHeights[end] ?? 0;
          const needed = rowHeight + (lastRow ? totalHeight : 0);
          if (used + needed > budget) break;
          used += rowHeight;
          end += 1;
        }
        if (end === index) end = index + 1;
        plan.push({
          start: index,
          end,
          showTotal: end >= rowHeights.length,
          showConditions: false,
          showHeader: true,
        });
        index = end;
        onFirstPage = false;
      }
    }
    const lastPage = plan[plan.length - 1];
    if (!lastPage) return;
    const lastBudget =
      (plan.length === 1 ? contentHeight - fixedHeight : contentHeight) - headerHeight - safety;
    const rowsOnLastPage = rowHeights.slice(lastPage.start, lastPage.end);
    const usedOnLastPage =
      rowsOnLastPage.reduce((sum, height) => sum + height, 0) + totalHeight;
    if (usedOnLastPage + gapBeforeConditions + conditionsHeight <= lastBudget) {
      lastPage.showConditions = true;
    } else {
      plan.push({ start: 0, end: 0, showTotal: false, showConditions: true, showHeader: false });
    }
    setTablePages((previous) =>
      previous && JSON.stringify(previous) === JSON.stringify(plan) ? previous : plan,
    );
  }, [layoutSignature]);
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

  const printInvoice = () => {
    if (!ready || busy) return;
    setError("");
    window.print();
  };

  const markAsSent = () => {
    if (!ready || busy) return;
    setSentFeedback("");
    const result = onMarkSent(
      sentProformaDraft(
        {
          customer: customer.trim(),
          number: number.trim(),
          date: date.trim(),
          totalRial: amounts.total,
          squareMetres: amounts.squareMetres,
        },
        p,
      ),
    );
    setSentFeedback(result ?? "پیش‌فاکتور به فهرست ارسال‌شده‌ها اضافه شد.");
  };

  const exportPDF = async () => {
    if (!pages.current || !ready) return;
    setBusy(true);
    setError("");
    try {
      await document.fonts.ready;
      const [{ toPng }, { jsPDF }] = await Promise.all([import("html-to-image"), import("jspdf")]);
      const elements = Array.from(pages.current.querySelectorAll<HTMLElement>(".invoice-page"));
      const first = elements[0];
      if (!first) throw new Error("No invoice pages");
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
      for (const [index, element] of elements.entries()) {
        const page = element.cloneNode(true) as HTMLElement;
        const drawings = Array.from(element.querySelectorAll<SVGSVGElement>("svg"));
        const pageDrawings = Array.from(page.querySelectorAll<SVGSVGElement>("svg"));
        for (const [drawingIndex, drawing] of drawings.entries()) {
          const target = pageDrawings[drawingIndex];
          if (!target) continue;
          inlineDrawingSvgStyles(drawing, target);
        }
        await Promise.all(Array.from(page.querySelectorAll("img")).map((img) => img.decode()));
        const png = await toPng(page, {
          width: 794,
          height: 1123,
          pixelRatio: 2,
          fontEmbedCSS: "",
          style: { zoom: "1", margin: "0", boxShadow: "none" },
        });
        if (index > 0) pdf.addPage();
        pdf.addImage(png, "PNG", 0, 0, 210, 297, undefined, "FAST");
      }
      const safe = (t: string) => t.trim().replace(/[^\p{L}\p{N}]+/gu, "-");
      pdf.save(`پیشنهاد-قیمت-${safe(customer)}-${safe(number)}.pdf`);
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
        {amounts.rows.slice(start, end).map((row) => (
          <tr key={row.id}>
            <td>{row.title}</td>
            <td className="invoice-description whitespace-pre-wrap">{descriptionFor(row)}</td>
            <td>{fa(amounts.squareMetres, 1)}</td>
            <td>
              متر مربع
              <br />
              (m²)
            </td>
            <td>{row.rate ? fa(row.rate) : "—"}</td>
            <td>{row.rate ? fa(row.amount) : "—"}</td>
          </tr>
        ))}
        {showTotal && (
          <tr className="invoice-sum">
            <th colSpan={2}>جمع کل:</th>
            <td>{fa(amounts.squareMetres, 1)}</td>
            <td>متر مربع</td>
            <td>{fa(amounts.unitTotal)}</td>
            <td data-testid="invoice-total">{fa(amounts.total)}</td>
          </tr>
        )}
      </tbody>
    </table>
  );

  const fixedSummary = (
    <>
      <div className="invoice-meta">
        <div>
          شماره: {number || "—"}
          <br />
          تاریخ: {date || "—"}
          <br />
          پیوست: {modelUrl ? "QR نمای سه‌بعدی" : "ندارد"}
        </div>
        <p>بسمه تعالی</p>
      </div>
      <h3 className="invoice-title">
        پیشنهاد قیمت سازه {p.structure === "spanish" ? "گاتیک اسپانیا" : "ایرانی"}
      </h3>
      <div className="invoice-customer">نام کارفرما: {customer || "—"}</div>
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
            ].map((value, index) => (
              <td key={index}>{fa(value, 1)}</td>
            ))}
          </tr>
        </tbody>
      </table>
      {hasCorridor(p) && (
        <p className="invoice-payment">
          کوریدور تک‌دهانه: {fa(p.spans * p.width, 2)} × {fa(corridorWidth(p), 2)} متر · پنجره سقفی{" "}
          {corridorDoubleWindow(p.length) ? "دوطرفه" : "یک‌طرفه"} · دو سازهٔ {fa(p.length / 2, 2)}{" "}
          متری، هرکدام {fa(p.spans)} دهانه
        </p>
      )}
      <p className="invoice-payment">
        سازه و متعلقات اعلام نیاز شده · پرداخت: {payment} · واحد پول: ریال
      </p>
      <p className="invoice-payment">محصول مورد کشت: {intendedCrop || "—"}</p>
      <p className="invoice-payment">محدوده پروژه: {formatProjectArea(projectLocation)}</p>
      {draft && (
        <p className="text-center font-bold">
          پیش‌نویس — نیازمند تکمیل قیمت‌ها یا بررسی متره؛ فاقد تأیید نهایی
        </p>
      )}
    </>
  );

  const conditionsSummary = (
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
          </div>
        )}
        <div className="invoice-signature">
          <p>با تشکر: شهاب الدین آهوئی</p>
          <img src={signature.url} alt="امضای شهاب الدین آهوئی" />
        </div>
      </div>
    </>
  );

  // تا پیش از اندازه‌گیری، همان چیدمان سه‌صفحه‌ای قبلی نمایش داده می‌شود.
  const fallbackPages: ProformaTablePage[] = [
    { start: 0, end: 1, showTotal: amounts.rows.length <= 1, showConditions: false, showHeader: true },
    {
      start: 1,
      end: Math.max(1, amounts.rows.length),
      showTotal: true,
      showConditions: false,
      showHeader: true,
    },
    { start: 0, end: 0, showTotal: false, showConditions: true, showHeader: false },
  ];
  const renderedPages = tablePages ?? fallbackPages;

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
            <Button type="button" variant="outline" disabled={!ready || busy} onClick={markAsSent}>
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
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            { label: "نام کارفرما", value: customer, update: setCustomer },
            { label: "شماره پیش‌فاکتور (دستی)", value: number, update: setNumber },
            { label: "تاریخ", value: date, update: setDate },
            { label: "نحوه پرداخت", value: payment, update: setPayment },
          ].map((field) => (
            <label key={field.label} className="space-y-1 text-sm">
              <span>{field.label}</span>
              <input
                className="w-full rounded-md border border-input bg-background px-3 py-2"
                value={field.value}
                dir={field.label.startsWith("شماره") ? "ltr" : undefined}
                placeholder={field.label.startsWith("شماره") ? "KKYT-1405-0001" : undefined}
                onChange={(e) => field.update(e.target.value)}
              />
            </label>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          شماره را دستی وارد کنید؛ در صورت تمایل قالب KKYT-1405-0001 را به‌کار ببرید.
        </p>
        <p className="text-sm text-muted-foreground">
          واحد مبالغ فرم رسمی: ریال · مساحت: {fa(amounts.squareMetres, 1)} متر مربع
        </p>
        {draft && (
          <p
            className="border-r-4 border-amber-500 bg-amber-50 p-3 text-sm text-amber-950"
            role="status"
          >
            PDF و چاپ به‌صورت پیش‌نویس فعال است. این پیش‌نویس شامل {fa(quote.missing.length)} قلم
            بدون قیمت و {fa(quote.issues.length)} مورد نیازمند بررسی متره است؛ مبلغ یا رابطهٔ نامشخص
            حدس زده نمی‌شود.
          </p>
        )}
        {!ready && (
          <p className="text-sm text-destructive" role="status">
            {amounts.squareMetres <= 0
              ? "برای تهیهٔ پیش‌نویس، ابعاد معتبر وارد کنید."
              : quote.groups.length === 0
                ? "برای تهیهٔ پیش‌نویس، دست‌کم یک گروه کالا انتخاب کنید."
                : !customer.trim()
                  ? "نام کارفرما را وارد کنید."
                  : "شمارهٔ پیش‌فاکتور را دستی وارد کنید."}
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
              لینک یا QR را برای کارفرما بفرستید؛ مدل در مرورگر باز می‌شود و نصب برنامه لازم نیست.
            </p>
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
              متن را می‌توانید ویرایش کنید.
            </p>
            {amounts.rows.map((row) => (
              <label key={row.id} className="block space-y-1 text-sm">
                <span>{row.title}</span>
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
              </label>
            ))}
          </div>
        </details>
        <details className="border-y border-border py-3">
          <summary className="cursor-pointer text-sm font-semibold">شرایط پیش‌فاکتور</summary>
          <div className="mt-3 space-y-3">
            <p className="text-xs text-muted-foreground">
              این موارد در صفحهٔ شرایط پیش‌فاکتور چاپ یا ذخیره می‌شوند.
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
      <div
        ref={layoutProbe}
        aria-hidden="true"
        className="invoice-preview print:hidden"
        style={{
          position: "absolute",
          insetInlineStart: "-20000px",
          top: 0,
          width: INVOICE_PAGE_WIDTH,
          visibility: "hidden",
          pointerEvents: "none",
          zIndex: -1,
        }}
      >
        <article
          className="invoice-page"
          style={{ height: "auto", overflow: "visible", boxShadow: "none", zoom: 1 }}
        >
          <img className="invoice-letterhead" src={letterhead.url} alt="" />
          <div className="invoice-body">
            {fixedSummary}
            {renderTable(0, amounts.rows.length, true)}
            {conditionsSummary}
          </div>
          <img className="invoice-footer" src={footer.url} alt="" />
        </article>
      </div>
      <div className="invoice-preview" ref={pages}>
        {renderedPages.map((pagePlan, index) => (
          <article
            className="invoice-page"
            key={index}
            aria-label={`صفحه ${fa(index + 1)} پیش‌فاکتور`}
          >
            <img
              className="invoice-letterhead"
              src={letterhead.url}
              alt="کیان کشت یاران توس — شرکت طراحی، ساخت و نصب سازه‌های گلخانه‌ای و شیدهاوس"
            />
            <img className="invoice-watermark" src={watermark.url} alt="" />
            <div className="invoice-body">
              {index === 0 && fixedSummary}
              {pagePlan.showHeader && renderTable(pagePlan.start, pagePlan.end, pagePlan.showTotal)}
              {pagePlan.showConditions && conditionsSummary}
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
            <img
              className="invoice-letterhead"
              src={letterhead.url}
              alt="کیان کشت یاران توس — شرکت طراحی، ساخت و نصب سازه‌های گلخانه‌ای و شیدهاوس"
            />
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
