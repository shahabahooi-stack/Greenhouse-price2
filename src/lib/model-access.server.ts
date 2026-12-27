import { z } from "zod";
import { normalizeMobile } from "@/lib/model-access";

const requestSchema = z.object({
  token: z.string().min(8).max(120),
  mobile: z.string().min(1).max(40),
});

// چند تلاش ناموفق پشت‌سرهم برای یک لینک موقتاً محدود می‌شود.
const failures = new Map<string, { count: number; resetAt: number }>();
const MAX_FAILURES = 15;
const FAILURE_WINDOW_MS = 15 * 60 * 1000;

function blocked(token: string): boolean {
  const entry = failures.get(token);
  if (!entry) return false;
  if (entry.resetAt <= Date.now()) {
    failures.delete(token);
    return false;
  }
  return entry.count >= MAX_FAILURES;
}

function recordFailure(token: string) {
  if (failures.size > 500) {
    const now = Date.now();
    for (const [key, entry] of failures) {
      if (entry.resetAt <= now) failures.delete(key);
    }
  }
  const entry = failures.get(token);
  if (!entry || entry.resetAt <= Date.now()) {
    failures.set(token, { count: 1, resetAt: Date.now() + FAILURE_WINDOW_MS });
    return;
  }
  entry.count += 1;
}

/** دسترسی کارفرما به نمای سه‌بعدی با شماره موبایل ثبت‌شده روی پیش‌فاکتور. */
export async function handleModelAccess(request: Request) {
  const { bindings, ensureSchema, json } = await import("@/integrations/store/server");
  if (request.headers.get("content-type")?.split(";")[0]?.trim() !== "application/json") {
    return json({ ok: false, error: "درخواست معتبر نیست." }, 415);
  }
  const origin = request.headers.get("origin");
  if (origin) {
    try {
      if (new URL(origin).host !== new URL(request.url).host) {
        return json({ ok: false, error: "درخواست از منبع نامعتبر رد شد." }, 403);
      }
    } catch {
      return json({ ok: false, error: "درخواست از منبع نامعتبر رد شد." }, 403);
    }
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "درخواست معتبر نیست." }, 400);
  }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) return json({ ok: false, error: "درخواست معتبر نیست." }, 400);

  const token = parsed.data.token.trim();
  const mobile = normalizeMobile(parsed.data.mobile);
  if (!mobile) {
    return json(
      { ok: false, error: "شماره موبایل را درست وارد کنید: ۱۱ رقم و شروع با ۰۹." },
      400,
    );
  }
  if (blocked(token)) {
    return json(
      { ok: false, error: "تلاش‌های ناموفق زیاد بود؛ چند دقیقهٔ دیگر دوباره امتحان کنید." },
      429,
    );
  }

  const { DB } = await bindings();
  await ensureSchema(DB);
  const row = await DB.prepare(
    "SELECT data FROM records WHERE table_name = 'proforma_drafts' AND id = ?",
  )
    .bind(token)
    .first<{ data: string }>();
  if (!row) {
    recordFailure(token);
    return json(
      { ok: false, error: "این لینک معتبر نیست یا پیش‌فاکتور آن حذف شده است." },
      404,
    );
  }

  let data: Record<string, unknown> = {};
  try {
    data = JSON.parse(row.data) as Record<string, unknown>;
  } catch {
    data = {};
  }
  const stored = normalizeMobile(
    typeof data["customer_mobile"] === "string"
      ? data["customer_mobile"]
      : typeof data["customerMobile"] === "string"
        ? data["customerMobile"]
        : "",
  );
  if (!stored) {
    return json(
      {
        ok: false,
        error:
          "شماره موبایل روی این پیش‌فاکتور ثبت نشده است؛ از فرستنده بخواهید آن را در پیش‌فاکتور وارد کند.",
      },
      403,
    );
  }
  if (stored !== mobile) {
    recordFailure(token);
    return json(
      { ok: false, error: "این شماره موبایل با پیش‌فاکتور هم‌خوانی ندارد." },
      403,
    );
  }
  failures.delete(token);
  return json({ ok: true }, 200);
}
