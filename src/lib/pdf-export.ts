/**
 * Robust HTML-to-PDF export for A4 documents (proforma, invoice).
 *
 * The DOM page is captured directly (not from a detached clone), images and fonts are
 * prepared first, and SVG paint styles are inlined temporarily so the browser renders
 * the page correctly inside the PDF.
 */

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

const FONT_STYLESHEET_URL =
  "https://fonts.googleapis.com/css2?family=Estedad:wght@500;700;800&family=Vazirmatn:wght@400;500;600;700&display=swap";

let fontEmbedPromise: Promise<string> | null = null;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return btoa(binary);
}

async function loadEmbeddedFontCss(): Promise<string> {
  try {
    const response = await fetch(FONT_STYLESHEET_URL, { mode: "cors" });
    if (!response.ok) return "";
    const css = await response.text();
    const urls = Array.from(new Set(css.match(/https:\/\/fonts\.gstatic\.com\/[^)]+/g) ?? []));
    if (urls.length === 0 || urls.length > 60) return "";
    const replacements = await Promise.all(
      urls.map(async (url) => {
        try {
          const font = await fetch(url, { mode: "cors" });
          if (!font.ok) return null;
          const data = arrayBufferToBase64(await font.arrayBuffer());
          return [url, `data:font/woff2;base64,${data}`] as const;
        } catch {
          return null;
        }
      }),
    );
    if (replacements.some((item) => item === null)) return "";
    let embedded = css;
    for (const item of replacements) {
      if (!item) continue;
      embedded = embedded.split(item[0]).join(item[1]);
    }
    if (embedded.includes("https://fonts.gstatic.com")) return "";
    return embedded;
  } catch {
    return "";
  }
}

function embeddedFontCss(): Promise<string> {
  fontEmbedPromise ??= loadEmbeddedFontCss();
  return fontEmbedPromise;
}

function normalizeColors() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  const cache = new Map<string, string>();
  return (value: string) => {
    if (!context || !/^(?:oklch|oklab|color)\(/i.test(value)) return value;
    const cached = cache.get(value);
    if (cached) return cached;
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = value;
    context.fillRect(0, 0, 1, 1);
    const [red, green, blue, alpha] = context.getImageData(0, 0, 1, 1).data;
    const normalized = `rgba(${red}, ${green}, ${blue}, ${(alpha ?? 255) / 255})`;
    cache.set(value, normalized);
    return normalized;
  };
}

function inlineSvgStyles(root: HTMLElement): () => void {
  const restores: Array<() => void> = [];
  const normalize = normalizeColors();
  const nodes = Array.from(root.querySelectorAll<SVGElement>("svg, svg *"));
  if (root instanceof SVGElement) nodes.unshift(root);
  for (const node of nodes) {
    if (!(node instanceof SVGElement)) continue;
    const computed = getComputedStyle(node);
    for (const property of svgPaintProperties) {
      const value = computed.getPropertyValue(property);
      if (!value) continue;
      const previous = node.style.getPropertyValue(property);
      const priority = node.style.getPropertyPriority(property);
      node.style.setProperty(property, normalize(value), priority);
      restores.push(() => {
        if (previous) node.style.setProperty(property, previous, priority);
        else node.style.removeProperty(property);
      });
    }
  }
  return () => {
    for (let index = restores.length - 1; index >= 0; index -= 1) restores[index]?.();
  };
}

async function waitForImages(root: HTMLElement): Promise<void> {
  const images = Array.from(root.querySelectorAll<HTMLImageElement>("img"));
  await Promise.all(
    images.map(async (image) => {
      if (!image.complete) {
        await new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, 6000);
          const done = () => {
            clearTimeout(timer);
            resolve();
          };
          image.addEventListener("load", done, { once: true });
          image.addEventListener("error", done, { once: true });
        });
      }
      try {
        await image.decode();
      } catch {
        /* A broken image must not cancel the whole PDF export. */
      }
    }),
  );
}

export type PdfExportOptions = {
  pages: HTMLElement[];
  orientation: "portrait" | "landscape";
  pageWidthMm: number;
  pageHeightMm: number;
  pixelWidth: number;
  pixelHeight: number;
  filename: string;
};

export type PdfExportResult = {
  rendered: number;
  failed: number[];
};

export async function exportPagesToPdf({
  pages,
  orientation,
  pageWidthMm,
  pageHeightMm,
  pixelWidth,
  pixelHeight,
  filename,
}: PdfExportOptions): Promise<PdfExportResult> {
  if (pages.length === 0) throw new Error("هیچ صفحه‌ای برای خروجی PDF پیدا نشد.");
  try {
    await document.fonts.ready;
  } catch {
    /* Continue with the fonts that are already available. */
  }
  const [{ toPng }, { jsPDF }] = await Promise.all([import("html-to-image"), import("jspdf")]);
  const fontEmbedCSS = await embeddedFontCss();
  const pdf = new jsPDF({ orientation, unit: "mm", format: "a4", compress: true });
  const failed: number[] = [];
  let rendered = 0;

  for (const [index, element] of pages.entries()) {
    let png = "";
    await waitForImages(element);
    const restore = inlineSvgStyles(element);
    try {
      const style = { zoom: "1", margin: "0", boxShadow: "none", transform: "none" };
      try {
        png = await toPng(element, {
          width: pixelWidth,
          height: pixelHeight,
          pixelRatio: 2,
          backgroundColor: "#ffffff",
          cacheBust: false,
          fontEmbedCSS,
          style,
        });
      } catch (firstCause) {
        console.warn(`High-resolution capture failed for page ${index + 1}; retrying.`, firstCause);
        png = await toPng(element, {
          width: pixelWidth,
          height: pixelHeight,
          pixelRatio: 1,
          backgroundColor: "#ffffff",
          cacheBust: false,
          fontEmbedCSS,
          style,
        });
      }
    } catch (cause) {
      console.error(`Unable to capture page ${index + 1} for PDF export.`, cause);
      failed.push(index);
    } finally {
      restore();
    }
    if (!png) continue;
    if (rendered > 0) pdf.addPage();
    pdf.addImage(png, "PNG", 0, 0, pageWidthMm, pageHeightMm, undefined, "FAST");
    rendered += 1;
    // Give the browser a chance to release the large canvas before the next page.
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  if (rendered === 0) throw new Error("رندر صفحه‌های PDF انجام نشد.");
  pdf.save(filename);
  return { rendered, failed };
}
