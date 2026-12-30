import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/store/client";
import { appRoles, roleLabels, type AppRole } from "@/integrations/supabase/roles";
import { oauthReturnPath } from "@/lib/oauth-return-path";
import {
  DEMO_PASSWORD,
  DEMO_USERNAME,
  isDemoCredential,
  isDemoModeEnabled,
  startDemoSession,
} from "@/lib/demo-mode";

export const Route = createFileRoute("/login")({
  validateSearch: (s: Record<string, unknown>) => {
    const reason =
      s["reason"] === "role" || s["reason"] === "suspended" ? s["reason"] : undefined;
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
  const [rememberIdentifier, setRememberIdentifier] = useState(false);
  const [password, setPassword] = useState("");
  const [passwordPreview, setPasswordPreview] = useState(false);
  const [mode, setMode] = useState<"login" | "register" | "reset">("login");
  const [pendingApproval, setPendingApproval] = useState(false);
  const [success, setSuccess] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [registrationPassword, setRegistrationPassword] = useState("");
  const [requestedRole, setRequestedRole] = useState<AppRole>("sales");

  useEffect(() => {
    try {
      const savedIdentifier = window.localStorage.getItem("portal-login-username");
      if (savedIdentifier) {
        setIdentifier(savedIdentifier);
        setRememberIdentifier(true);
      }
    } catch (cause) {
      console.error("Unable to load the remembered portal username.", cause);
    }
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    setPendingApproval(false);
    try {
      // حالت دمو فقط در پیش‌نمایش توسعه و با اعتبار ثابت دمو.
      if (isDemoCredential(identifier, password)) {
        startDemoSession();
        try {
          if (rememberIdentifier) {
            window.localStorage.setItem("portal-login-username", identifier.trim());
          } else {
            window.localStorage.removeItem("portal-login-username");
          }
        } catch (cause) {
          console.error("Unable to save the remembered portal username.", cause);
        }
        window.location.assign(next);
        return;
      }
      if (isDemoModeEnabled) {
        throw new Error("نام کاربری یا رمز ورود دمو درست نیست.");
      }
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const payload: unknown = await response.json();
      if (
        !response.ok &&
        typeof payload === "object" &&
        payload !== null &&
        "pendingApproval" in payload &&
        payload.pendingApproval === true
      ) {
        setPendingApproval(true);
        return;
      }
      if (
        !response.ok ||
        typeof payload !== "object" ||
        payload === null ||
        !("success" in payload) ||
        payload.success !== true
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
      await supabase.auth.setSession();
      try {
        if (rememberIdentifier) {
          window.localStorage.setItem("portal-login-username", identifier.trim());
        } else {
          window.localStorage.removeItem("portal-login-username");
        }
      } catch (cause) {
        console.error("Unable to save the remembered portal username.", cause);
      }
      window.location.assign(next);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "ورود انجام نشد؛ دوباره تلاش کنید.");
    } finally {
      setBusy(false);
    }
  }

  /** فراموشی رمز: درخواست برای مدیر سامانه ثبت می‌شود و رمز موقت را مدیر می‌سازد. */
  async function requestPasswordReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset_request", identifier }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        const message =
          typeof payload === "object" &&
          payload !== null &&
          "error" in payload &&
          typeof payload.error === "string"
            ? payload.error
            : "ثبت درخواست بازیابی رمز انجام نشد؛ دوباره تلاش کنید.";
        throw new Error(message);
      }
      setSuccess(
        typeof payload === "object" &&
          payload !== null &&
          "message" in payload &&
          typeof payload.message === "string"
          ? payload.message
          : "درخواست بازیابی رمز برای مدیر سامانه ثبت شد.",
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "ثبت درخواست بازیابی رمز انجام نشد.");
    } finally {
      setBusy(false);
    }
  }

  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "register",
          email,
          username,
          displayName,
          password: registrationPassword,
          requestedRole,
        }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        const message =
          typeof payload === "object" &&
          payload !== null &&
          "error" in payload &&
          typeof payload.error === "string"
            ? payload.error
            : "ثبت‌نام انجام نشد؛ اطلاعات را بررسی کنید.";
        throw new Error(message);
      }
      setSuccess(
        typeof payload === "object" &&
          payload !== null &&
          "message" in payload &&
          typeof payload.message === "string"
          ? payload.message
          : "درخواست عضویت شما با موفقیت ثبت شد. دسترسی شما پس از تأیید مدیر سامانه فعال خواهد شد.",
      );
      setDisplayName("");
      setUsername("");
      setEmail("");
      setRegistrationPassword("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "ثبت‌نام انجام نشد؛ دوباره تلاش کنید.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main
      className="relative isolate flex min-h-screen items-center justify-center overflow-hidden px-4 py-10"
      dir="rtl"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[#f3ecd9]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 opacity-60"
        style={{
          backgroundImage:
            "radial-gradient(60rem 34rem at 85% -10%, rgba(255,255,255,0.8), transparent 62%), radial-gradient(48rem 28rem at 5% 108%, rgba(35,35,38,0.1), transparent 62%), linear-gradient(to left, rgba(35,35,38,0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(35,35,38,0.045) 1px, transparent 1px)",
          backgroundSize: "auto, auto, 58px 58px, 58px 58px",
        }}
      />
      <section className="relative z-10 w-full max-w-sm space-y-5 rounded-[28px] border border-white/70 bg-white/95 p-5 text-foreground shadow-[0_36px_80px_-44px_rgba(35,35,38,0.45)] sm:p-6">
        <div className="space-y-4 text-center">
          <img
            src="/icons/kk-emblem-192.png"
            alt="کیان کشت یاران توس"
            className="mx-auto h-14 w-28 rounded-md object-contain"
          />
          <div>
            <p className="text-sm font-semibold text-muted-foreground">پورتال سازمانی</p>
            <h1 className="mt-1 font-display text-2xl font-bold">ورود به کیان کشت یاران توس</h1>
          </div>
          <p className="text-sm leading-6 text-muted-foreground">
            برای دسترسی به پروژه‌ها، متره و امکانات سازمانی وارد حساب کاری خود شوید.
          </p>
        </div>
        {isDemoModeEnabled && (
          <p
            className="rounded-2xl border border-border bg-muted/70 p-3 text-center text-sm leading-6 text-foreground"
            role="status"
          >
            ورود نمایشی پیش‌نمایش: نام کاربری <bdi dir="ltr">{DEMO_USERNAME}</bdi> و رمز{" "}
            <bdi dir="ltr">{DEMO_PASSWORD}</bdi>
          </p>
        )}
        {reason === "role" && (
          <p
            className="rounded-2xl border border-border bg-muted/70 p-3 text-sm leading-6 text-foreground"
            role="status"
          >
            حساب شما در انتظار تأیید مدیر سامانه است.
          </p>
        )}
        {reason === "suspended" && (
          <p
            className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm leading-6 text-destructive"
            role="alert"
          >
            دسترسی این حساب توسط مدیر سامانه تعلیق شده است.
          </p>
        )}
        {!isDemoModeEnabled && <div className="grid grid-cols-2 rounded-2xl bg-secondary p-1 shadow-inner">
          <button
            type="button"
            className={`rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
              mode !== "register" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
            }`}
            onClick={() => {
              setMode("login");
              setError("");
              setSuccess("");
            }}
          >
            ورود پرسنل
          </button>
          <button
            type="button"
            className={`rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
              mode === "register" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
            }`}
            onClick={() => {
              setMode("register");
              setError("");
              setSuccess("");
            }}
          >
            ثبت‌نام پرسنل جدید
          </button>
        </div>}
        {pendingApproval && mode === "login" && (
          <p
            className="rounded-2xl border border-border bg-muted/70 p-3 text-sm leading-6 text-foreground"
            role="status"
          >
            حساب شما در انتظار تأیید مدیر سامانه است.
          </p>
        )}
        {success && (
          <p
            className="rounded-2xl border border-border bg-muted/70 p-3 text-sm leading-6 text-foreground"
            role="status"
          >
            {success}
          </p>
        )}
        {mode === "login" ? (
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
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <input
                type="checkbox"
                checked={rememberIdentifier}
                onChange={(event) => setRememberIdentifier(event.target.checked)}
              className="size-[18px] shrink-0 cursor-pointer rounded-md border-input accent-primary shadow-sm"
              />
              مرا به خاطر بسپار
            </label>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button className="w-full" disabled={busy} type="submit">
              {busy ? "در حال ورود…" : "ورود امن"}
            </Button>
            {!isDemoModeEnabled && <button
              type="button"
              className="mx-auto block text-xs font-semibold text-foreground underline-offset-4 hover:underline"
              onClick={() => {
                setMode("reset");
                setError("");
                setSuccess("");
              }}
            >
              رمز عبور را فراموش کرده‌اید؟
            </button>}
          </form>
        ) : mode === "register" ? (
          <form className="space-y-4" autoComplete="on" onSubmit={register}>
            <label className="block space-y-2 text-sm font-medium">
              نام و نام خانوادگی
              <Input
                autoComplete="name"
                required
                maxLength={100}
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
              />
            </label>
            <label className="block space-y-2 text-sm font-medium">
              نام کاربری انتخابی
              <Input
                autoComplete="username"
                required
                minLength={3}
                maxLength={40}
                pattern="[a-zA-Z0-9._-]+"
                value={username}
                onChange={(event) => setUsername(event.target.value.toLowerCase())}
              />
            </label>
            <label className="block space-y-2 text-sm font-medium">
              ایمیل کاری
              <Input
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
            <label className="block space-y-2 text-sm font-medium">
              واحد سازمانی درخواستی
              <select
                className="h-10 w-full rounded-xl border border-input bg-card px-3.5 shadow-sm transition-all hover:border-foreground/25 focus:border-foreground focus:bg-card focus:outline-none focus:ring-4 focus:ring-foreground/15"
                value={requestedRole}
                onChange={(event) => setRequestedRole(event.target.value as AppRole)}
              >
                {appRoles.filter((role) => role !== "admin").map((role) => (
                  <option key={role} value={role}>
                    {roleLabels[role]}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-2 text-sm font-medium">
              رمز عبور
              <Input
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={256}
                value={registrationPassword}
                onChange={(event) => setRegistrationPassword(event.target.value)}
              />
            </label>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button className="w-full" disabled={busy} type="submit">
              {busy ? "در حال ثبت درخواست…" : "ثبت درخواست عضویت"}
            </Button>
            <p className="text-center text-xs leading-5 text-muted-foreground">
              دسترسی سامانه پس از بررسی و تأیید مدیر ارشد فعال می‌شود.
            </p>
          </form>
        ) : (
          <form className="space-y-4" autoComplete="on" onSubmit={requestPasswordReset}>
            <p className="text-sm leading-6 text-muted-foreground">
              نام کاربری یا ایمیل حساب کاری خود را وارد کنید. درخواست شما برای مدیر سامانه ثبت می‌شود و
              رمز موقت را از ایشان دریافت می‌کنید.
            </p>
            <label className="block space-y-2 text-sm font-medium">
              نام کاربری یا ایمیل
              <Input
                name="identifier"
                autoComplete="username"
                required
                maxLength={254}
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
              />
            </label>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button className="w-full" disabled={busy} type="submit">
              {busy ? "در حال ثبت درخواست…" : "ثبت درخواست بازیابی رمز"}
            </Button>
            <button
              type="button"
              className="mx-auto block text-xs font-semibold text-foreground underline-offset-4 hover:underline"
              onClick={() => {
                setMode("login");
                setError("");
                setSuccess("");
              }}
            >
              بازگشت به صفحهٔ ورود
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
