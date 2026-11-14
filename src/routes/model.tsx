import { ClientOnly, createFileRoute, Link } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { ArrowRight, Rotate3D } from "lucide-react";
import { Button } from "@/components/ui/button";
import { parseModelShareSearch } from "@/lib/model-share";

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

function SharedModelPage() {
  const model = parseModelShareSearch(Route.useSearch());

  if (!model.valid) {
    return (
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center gap-4 px-5 text-center">
        <h1 className="text-2xl font-bold">لینک نمایش مدل معتبر نیست</h1>
        <p className="text-muted-foreground">
          لطفاً لینک کامل و اصلی نمایش سه‌بعدی را از فرستنده دریافت کنید.
        </p>
        <Button asChild>
          <Link to="/" search={{ module: "dashboard" }}>
            <ArrowRight />
            بازگشت به سایت
          </Link>
        </Button>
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
          برای چرخاندن مدل، آن را با یک انگشت بکشید؛ برای بزرگ‌نمایی از دو انگشت استفاده کنید. این
          تصویر، نمای مفهومی است و جزئیات اجرایی اتصالات، پنجره و کوریدور را نمایش نمی‌دهد.
        </p>
        <div className="text-center">
          <Button variant="outline" asChild>
            <Link to="/" search={{ module: "dashboard" }}>
              <ArrowRight />
              بازگشت به سایت
            </Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
