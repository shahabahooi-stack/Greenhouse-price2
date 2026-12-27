import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useState, type FormEvent } from "react";
import { Rotate3D, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { normalizeMobile } from "@/lib/model-access";
import { parseModelShareSearch } from "@/lib/model-share";
import { supabase } from "@/integrations/store/client";

const GreenhouseModel = lazy(() => import("@/components/three/GreenhouseModel"));

export const Route = createFileRoute("/model")({
  validateSearch: (search) => search,
  head: () => ({
    meta: [
      { title: "نمای سه‌بعدی گلخانه | کیان کشت یاران توس" },
      {
        name: "description",
        content: "مشاهدهٔ تعاملی مدل سه‌بعدی گلخانه در مرورگر موبایل و رایانه.",
      },
      { property: "og:title", content: "نمای سه‌بعدی گلخانه | کیان کشت یاران توس" },
      {
        property: "og:description",
        content: "مدل سه‌بعدی گلخانه را در مرورگر بچرخانید و بزرگ‌نمایی کنید.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SharedModelPage,
});

type AccessState = "checking" | "needs-mobile" | "granted" | "no-token";

function SharedModelPage() {
  const search = Route.useSearch();
  const model = parseModelShareSearch(search);
  const token = typeof search["tk"] === "string" ? search["tk"] : "";
  const [access, setAccess] = useState<AccessState>("checking");
  const [staff, setStaff] = useState(false);
  const [mobile, setMobile] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      if (token) {
        try {
          if (window.sessionStorage.getItem(`kk-model-access:${token}`) === "granted") {
            if (active) setAccess("granted");
            return;
          }
        } catch {
          /* sessionStorage may be unavailable */
        }
      }
      const { data } = await supabase.auth.getSession();
      if (!active) return;
      if (data.session) {
        setStaff(true);
        setAccess("granted");
        return;
      }
      setAccess(token ? "needs-mobile" : "no-token");
    })();
    return () => {
      active = false;
    };
  }, [token]);

  async function unlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || busy) return;
    setError("");
    const normalized = normalizeMobile(mobile);
    if (!normalized) {
      setError("شماره موبایل را درست وارد کنید: ۱۱ رقم و شروع با ۰۹.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/model-access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ token, mobile: normalized }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string }
        | null;
      if (!response.ok || payload?.ok !== true) {
        setError(payload?.error ?? "ورود انجام نشد؛ دوباره تلاش کنید.");
        return;
      }
      try {
        window.sessionStorage.setItem(`kk-model-access:${token}`, "granted");
      } catch {
        /* sessionStorage may be unavailable */
      }
      setAccess("granted");
    } catch {
      setError("ارتباط با سرور برقرار نشد؛ اتصال اینترنت را بررسی کنید.");
    } finally {
      setBusy(false);
    }
  }

  if (!model.valid) {
    return (
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center gap-4 px-5 text-center">
        <h1 className="text-2xl font-bold">لینک نمایش مدل معتبر نیست</h1>
        <p className="text-muted-foreground">
          لطفاً لینک کامل و اصلی نمایش سه‌بعدی را از فرستنده دریافت کنید.
        </p>
      </main>
    );
  }

  const { inputs, slope } = model;
  return (
    <main className="min-h-screen bg-background px-3 py-5 sm:px-6 sm:py-8">
      <div className="mx-auto max-w-6xl space-y-4">
        <header className="flex items-center gap-3">
          <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
            <Rotate3D />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold sm:text-2xl">نمای سه‌بعدی گلخانه</h1>
            <p className="text-sm text-muted-foreground">کیان کشت یاران توس</p>
          </div>
        </header>

        {access === "checking" && (
          <section className="rounded-2xl border border-border bg-card p-8 text-center text-muted-foreground shadow-soft">
            در حال بررسی دسترسی…
          </section>
        )}

        {access === "no-token" && (
          <section className="mx-auto max-w-md space-y-3 rounded-2xl border border-border bg-card p-6 text-center shadow-soft">
            <h2 className="font-semibold">دیدن مدل سه‌بعدی با شماره موبایل پیش‌فاکتور</h2>
            <p className="text-sm leading-7 text-muted-foreground">
              QR روی پیش‌فاکتور را دوباره اسکن کنید یا لینک کامل را از فرستنده بگیرید. با این لینک
              می‌توانید با شماره موبایلی که روی پیش‌فاکتور ثبت شده وارد شوید.
            </p>
          </section>
        )}

        {access === "needs-mobile" && (
          <section className="mx-auto max-w-md space-y-4 rounded-2xl border border-border bg-card p-6 shadow-soft">
            <div className="flex items-center gap-3">
              <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                <Smartphone />
              </div>
              <div>
                <h2 className="font-semibold">ورود کارفرما</h2>
                <p className="text-xs text-muted-foreground">
                  شماره موبایلی را که روی پیش‌فاکتور ثبت شده وارد کنید.
                </p>
              </div>
            </div>
            <form className="space-y-3" onSubmit={unlock}>
              <label className="block space-y-1 text-sm">
                <span>شماره موبایل</span>
                <Input
                  inputMode="tel"
                  dir="ltr"
                  required
                  maxLength={20}
                  placeholder="09xxxxxxxxx"
                  className="tabular-nums"
                  value={mobile}
                  onChange={(event) => setMobile(event.target.value)}
                />
              </label>
              {error && (
                <p className="text-sm text-destructive" role="alert">
                  {error}
                </p>
              )}
              <Button className="w-full" type="submit" disabled={busy}>
                {busy ? "در حال بررسی…" : "دیدن نمای سه‌بعدی"}
              </Button>
            </form>
          </section>
        )}

        {access === "granted" && (
          <>
            <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
              <ClientOnly
                fallback={
                  <p className="p-8 text-center text-muted-foreground">
                    در حال آماده‌سازی نمایشگر سه‌بعدی…
                  </p>
                }
              >
                <Suspense
                  fallback={
                    <p className="p-8 text-center text-muted-foreground">
                      در حال بارگذاری مدل سه‌بعدی…
                    </p>
                  }
                >
                  <GreenhouseModel p={inputs} slope={slope} />
                </Suspense>
              </ClientOnly>
            </section>
            <p className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm leading-7 text-muted-foreground">
              برای چرخاندن مدل، آن را با یک انگشت بکشید؛ برای بزرگ‌نمایی از دو انگشت استفاده
              کنید. این تصویر، نمای مفهومی است و جزئیات اجرایی اتصالات، پنجره و کوریدور را نمایش
              نمی‌دهد.
            </p>
            {staff && (
              <div className="text-center">
                <Button variant="outline" asChild>
                  <a href="/?module=dashboard">بازگشت به سایت</a>
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
