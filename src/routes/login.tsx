import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { oauthReturnPath } from "@/lib/oauth-return-path";
import companyLogo from "@/assets/proforma/company-logo.png.asset.json";
import "@lovable.dev/cloud-auth-js/styles.css";

export const Route = createFileRoute("/login")({
  validateSearch: (s: Record<string, unknown>) => {
    const reason = s["reason"] === "role" ? "role" : undefined;
    return {
      next: oauthReturnPath(s["next"]),
      ...(reason ? { reason } : {}),
    };
  },
  head: () => ({
    meta: [
      { title: "ورود به پورتال | کیان کشت یاران توس" },
      { name: "description", content: "ورود امن کارکنان به پورتال سازمانی کیان کشت یاران توس." },
      { property: "og:title", content: "ورود به پورتال کیان کشت یاران توس" },
      { property: "og:description", content: "ورود امن کارکنان به سامانهٔ مدیریت گلخانه." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Login,
});
function Login() {
  const { next, reason } = Route.useSearch();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [passwordPreview, setPasswordPreview] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const payload: unknown = await response.json();
      if (
        !response.ok ||
        typeof payload !== "object" ||
        payload === null ||
        !("access_token" in payload) ||
        !("refresh_token" in payload) ||
        typeof payload.access_token !== "string" ||
        typeof payload.refresh_token !== "string"
      ) {
        const message =
          typeof payload === "object" &&
          payload !== null &&
          "error" in payload &&
          typeof payload.error === "string"
            ? payload.error
            : "ورود انجام نشد؛ اطلاعات را بررسی کنید.";
        throw new Error(message);
      }
      const { error: sessionError } = await supabase.auth.setSession({
        access_token: payload.access_token,
        refresh_token: payload.refresh_token,
      });
      if (sessionError) throw sessionError;
      window.location.assign(next);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "ورود انجام نشد؛ دوباره تلاش کنید.");
    } finally {
      setBusy(false);
    }
  }

  async function login(provider: "google" | "lovable") {
    setBusy(true);
    setError("");
    try {
      const result = await lovable.auth.signInWithOAuth(provider, {
        redirect_uri: new URL(next, window.location.origin).href,
      });
      if (result.error) throw result.error;
      const { data } = await supabase.auth.getSession();
      if (data.session) window.location.assign(next);
    } catch {
      setError("ورود انجام نشد؛ دوباره تلاش کنید.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main
      className="flex min-h-screen items-center justify-center bg-secondary/30 px-4 py-10"
      dir="rtl"
    >
      <section className="w-full max-w-md space-y-6 rounded-2xl border border-border bg-card p-6 shadow-soft sm:p-8">
        <div className="space-y-4 text-center">
          <img
            src={companyLogo.url}
            alt="کیان کشت یاران توس"
            className="mx-auto h-20 w-40 object-contain"
          />
          <div>
            <p className="text-sm font-semibold text-primary">پورتال سازمانی</p>
            <h1 className="mt-1 font-display text-2xl font-bold">ورود به کیان کشت یاران توس</h1>
          </div>
          <p className="text-sm leading-6 text-muted-foreground">
            برای دسترسی به پروژه‌ها، متره و امکانات سازمانی وارد حساب کاری خود شوید.
          </p>
        </div>
        {reason === "role" && (
          <p
            className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm leading-6 text-amber-900"
            role="status"
          >
            ورود انجام شد اما برای این حساب نقشی تعریف نشده است. از مدیر سامانه بخواهید دسترسی شما
            را تعیین کند.
          </p>
        )}
        <form className="space-y-4" autoComplete="on" onSubmit={submit}>
          <label className="block space-y-2 text-sm font-medium">
            نام کاربری یا ایمیل
            <Input
              name="username"
              autoComplete="username"
              required
              maxLength={254}
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
            />
          </label>
          <label className="block space-y-2 text-sm font-medium">
            رمز عبور
            <span className="relative block">
              <Input
                name="password"
                type={passwordPreview ? "text" : "password"}
                autoComplete="current-password"
                className="pl-10"
                required
                maxLength={256}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <button
                type="button"
                aria-label={passwordPreview ? "پنهان‌کردن رمز عبور" : "نمایش رمز با نگه‌داشتن"}
                title="برای دیدن رمز نگه دارید"
                className="absolute left-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
                onPointerDown={(event) => {
                  event.preventDefault();
                  setPasswordPreview(true);
                }}
                onPointerUp={() => setPasswordPreview(false)}
                onPointerLeave={() => setPasswordPreview(false)}
                onPointerCancel={() => setPasswordPreview(false)}
                onKeyDown={(event) => {
                  if (event.key === " ") setPasswordPreview(true);
                }}
                onKeyUp={(event) => {
                  if (event.key === " ") setPasswordPreview(false);
                }}
                onBlur={() => setPasswordPreview(false)}
              >
                {passwordPreview ? (
                  <EyeOff className="size-4" aria-hidden="true" />
                ) : (
                  <Eye className="size-4" aria-hidden="true" />
                )}
              </button>
            </span>
          </label>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button className="w-full" disabled={busy} type="submit">
            {busy ? "در حال ورود…" : "ورود امن"}
          </Button>
        </form>
        <div className="border-t border-border pt-4">
          <p className="mb-3 text-center text-xs text-muted-foreground">
            یا ورود با حساب سازمانی متصل‌شده
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button
              className="lovable-auth-button"
              variant="outline"
              disabled={busy}
              onClick={() => login("lovable")}
            >
              ورود با Lovable
            </Button>
            <Button variant="outline" disabled={busy} onClick={() => login("google")}>
              ادامه با Google
            </Button>
          </div>
        </div>
        <p className="text-center text-xs text-muted-foreground">
          ثبت‌نام عمومی غیرفعال است؛ برای ایجاد حساب با مدیر سامانه تماس بگیرید.
        </p>
      </section>
    </main>
  );
}
