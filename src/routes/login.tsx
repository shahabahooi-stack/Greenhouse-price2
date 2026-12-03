import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { appRoles, roleLabels, type AppRole } from "@/integrations/supabase/roles";
import { oauthReturnPath } from "@/lib/oauth-return-path";
import { LoginStarfield } from "@/components/LoginStarfield";
import companyLogo from "@/assets/kiankesht-emblem.png.asset.json";
import "@lovable.dev/cloud-auth-js/styles.css";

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
  const [mode, setMode] = useState<"login" | "register" | "forgot" | "reset">("login");
  const [pendingApproval, setPendingApproval] = useState(false);
  const [success, setSuccess] = useState("");
  const [forgotIdentifier, setForgotIdentifier] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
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

  useEffect(() => {
    const { data: authListener } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setMode("reset");
        setError("");
        setSuccess("");
      }
    });
    if (typeof window !== "undefined" && window.location.hash.includes("type=recovery")) {
      setMode("reset");
    }
    return () => authListener.subscription.unsubscribe();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    setPendingApproval(false);
    try {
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
        "درخواست عضویت شما با موفقیت ثبت شد. دسترسی شما پس از تأیید مدیر سامانه فعال خواهد شد.",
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

  async function requestPasswordReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "forgot_password",
          identifier: forgotIdentifier,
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
            : "ارسال لینک بازیابی انجام نشد؛ دوباره تلاش کنید.";
        throw new Error(message);
      }
      const message =
        typeof payload === "object" &&
        payload !== null &&
        "message" in payload &&
        typeof payload.message === "string"
          ? payload.message
          : "پیوند بازیابی رمز عبور ارسال شد. لطفاً ایمیل خود را بررسی کنید.";
      setSuccess(message);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "ارسال لینک بازیابی انجام نشد؛ دوباره تلاش کنید.");
    } finally {
      setBusy(false);
    }
  }

  async function updatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (newPassword.length < 8) {
      setError("رمز عبور جدید باید حداقل ۸ کاراکتر باشد.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("رمز عبور جدید و تکرار آن یکسان نیستند.");
      return;
    }

    setBusy(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
      if (updateError) throw updateError;
      setSuccess("رمز عبور جدید با موفقیت ذخیره شد. اکنون وارد شوید.");
      setMode("login");
      setNewPassword("");
      setConfirmPassword("");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "ذخیره رمز عبور جدید انجام نشد؛ دوباره تلاش کنید.",
      );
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
      className="relative isolate flex min-h-screen items-center justify-center overflow-hidden px-4 py-10"
      dir="rtl"
    >
      <LoginStarfield />
      <section className="dark relative z-10 w-full max-w-sm space-y-5 rounded-2xl border border-border/50 bg-card/30 text-foreground p-5 shadow-2xl backdrop-blur-[3px] sm:p-6">
        <div className="space-y-4 text-center">
          <img
            src={companyLogo.url}
            alt="کیان کشت یاران توس"
            className="mx-auto h-14 w-28 rounded-md object-contain"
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
        {(mode === "login" || mode === "register") && (
          <div className="grid grid-cols-2 rounded-xl bg-secondary/70 p-1">
            <button
              type="button"
              className={`rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
                mode === "login" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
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
          </div>
        )}
        {pendingApproval && mode === "login" && (
          <p
            className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm leading-6 text-amber-900"
            role="status"
          >
            حساب شما در انتظار تأیید مدیر سامانه است.
          </p>
        )}
        {success && (
          <p
            className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm leading-6 text-emerald-800"
            role="status"
          >
            {success}
          </p>
        )}
        {mode === "login" && (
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
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <input
                  type="checkbox"
                  checked={rememberIdentifier}
                  onChange={(event) => setRememberIdentifier(event.target.checked)}
                  className="size-4 accent-primary"
                />
                مرا به خاطر بسپار
              </label>
              <button
                type="button"
                className="text-xs font-semibold text-primary hover:underline"
                onClick={() => {
                  setMode("forgot");
                  setError("");
                  setSuccess("");
                }}
              >
                فراموشی رمز عبور؟
              </button>
            </div>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button className="w-full" disabled={busy} type="submit">
              {busy ? "در حال ورود…" : "ورود امن"}
            </Button>
          </form>
        )}
        {mode === "register" && (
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
                className="h-10 w-full rounded-md border border-input bg-background px-3"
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
              <span className="text-xs text-muted-foreground">
                رمز عبور باید حداقل ۸ کاراکتر و ترکیبی از حروف انگلیسی بزرگ، کوچک و اعداد باشد.
              </span>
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
        )}
        {mode === "forgot" && (
          <form className="space-y-4" autoComplete="on" onSubmit={requestPasswordReset}>
            <div className="space-y-2 text-center">
              <h2 className="text-lg font-bold">بازیابی رمز عبور</h2>
              <p className="text-sm leading-6 text-muted-foreground">
                نام کاربری یا ایمیل کاری خود را وارد کنید تا لینک بازیابی ارسال شود.
              </p>
            </div>
            <label className="block space-y-2 text-sm font-medium">
              نام کاربری یا ایمیل کاری
              <Input
                name="identifier"
                autoComplete="username"
                required
                maxLength={254}
                value={forgotIdentifier}
                onChange={(event) => setForgotIdentifier(event.target.value)}
              />
            </label>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button className="w-full" disabled={busy} type="submit">
              {busy ? "در حال ارسال…" : "ارسال لینک بازیابی"}
            </Button>
            <button
              type="button"
              className="w-full text-center text-sm font-semibold text-primary hover:underline"
              disabled={busy}
              onClick={() => {
                setMode("login");
                setError("");
                setSuccess("");
              }}
            >
              بازگشت به صفحه ورود
            </button>
          </form>
        )}
        {mode === "reset" && (
          <form className="space-y-4" autoComplete="on" noValidate onSubmit={updatePassword}>
            <div className="space-y-2 text-center">
              <h2 className="text-lg font-bold">تعیین رمز عبور جدید</h2>
            </div>
            <label className="block space-y-2 text-sm font-medium">
              رمز عبور جدید
              <Input
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={256}
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
              />
            </label>
            <label className="block space-y-2 text-sm font-medium">
              تکرار رمز عبور جدید
              <Input
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={256}
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
              />
            </label>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button className="w-full" disabled={busy} type="submit">
              {busy ? "در حال ذخیره…" : "ذخیره رمز جدید"}
            </Button>
          </form>
        )}
        {mode === "login" && (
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
        )}
      </section>
    </main>
  );
}
