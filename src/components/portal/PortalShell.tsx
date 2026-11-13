import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  Activity,
  Calculator,
  ChartNoAxesCombined,
  FolderKanban,
  LogOut,
  Truck,
  WalletCards,
  Tags,
  Users,
  ClipboardList,
  BookOpenText,
  Store,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import companyLogo from "@/assets/proforma/company-logo.png.asset.json";
import { supabase } from "@/integrations/supabase/client";
import {
  canAccessModule,
  roleLabels,
  type AppRole,
  type PortalModule,
} from "@/integrations/supabase/roles";
import type { PortalAuth } from "./auth-context";
import { FloatingStaffChat } from "./PortalModules";

const navigation: { id: PortalModule; label: string; icon: typeof Calculator }[] = [
  { id: "dashboard", label: "داشبورد و گزارش‌ها", icon: ChartNoAxesCombined },
  { id: "calculator", label: "متره و محاسبات", icon: Calculator },
  { id: "projects", label: "پروژه‌ها و کارفرمایان", icon: FolderKanban },
  { id: "activity", label: "رصد فعالیت‌ها", icon: Activity },
  { id: "pricing", label: "مدیریت قیمت‌های پایه", icon: Tags },
  { id: "users", label: "کاربران و پرسنل", icon: Users },
  { id: "logistics", label: "لجستیک و بارگیری", icon: Truck },
  { id: "finance", label: "قراردادها و چک‌ها", icon: WalletCards },
  { id: "site-logs", label: "گزارش روزانهٔ کارگاه", icon: ClipboardList },
  { id: "ledger", label: "مستندات مالی پروژه‌ها", icon: BookOpenText },
  { id: "suppliers", label: "تأمین‌کنندگان و استعلام", icon: Store },
];

export function PortalShell({
  module,
  auth,
  children,
}: {
  module: PortalModule;
  auth: PortalAuth;
  children: ReactNode;
}) {
  const [logoutError, setLogoutError] = useState("");
  const visibleNavigation = navigation.filter((item) => canAccessModule(auth.role, item.id));

  async function logout() {
    setLogoutError("");
    const { error } = await supabase.auth.signOut();
    if (error) {
      console.error("Unable to sign out of the portal.", error);
      setLogoutError("خروج انجام نشد؛ اتصال را بررسی و دوباره تلاش کنید.");
      return;
    }
    window.location.assign("/login");
  }

  const navItems = visibleNavigation.map(({ id, label, icon: Icon }) => (
    <Link
      key={id}
      to="/"
      search={{ module: id }}
      aria-current={module === id ? "page" : undefined}
      className={`flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
        module === id
          ? "bg-primary text-primary-foreground shadow-sm"
          : "text-muted-foreground hover:bg-secondary hover:text-foreground"
      }`}
    >
      <Icon className="size-4 shrink-0" />
      <span>{label}</span>
    </Link>
  ));

  return (
    <div className="min-h-screen bg-secondary/30 text-foreground" dir="rtl">
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 shadow-sm backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4 px-4 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src={companyLogo.url}
              alt="کیان کشت یاران توس"
              className="h-11 w-24 shrink-0 object-contain sm:h-12 sm:w-28"
            />
            <div className="hidden min-w-0 border-r border-border pr-3 sm:block">
              <p className="truncate text-sm font-bold text-primary">پورتال مدیریت</p>
              <p className="truncate text-xs text-muted-foreground">کیان کشت یاران توس</p>
            </div>
          </div>
          <div className="flex min-w-0 items-center gap-3">
            <div className="hidden text-left sm:block">
              <p className="max-w-48 truncate text-sm font-semibold">{auth.displayName}</p>
              <p className="text-xs text-muted-foreground">{roleLabels[auth.role]}</p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={logout}>
              <LogOut className="size-4" />
              خروج
            </Button>
          </div>
        </div>
        <nav
          aria-label="بخش‌های پورتال"
          className="flex gap-1 overflow-x-auto border-t border-border px-3 py-2 lg:hidden"
        >
          {navItems}
        </nav>
      </header>

      <div className="mx-auto grid max-w-[1600px] lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="sticky top-[73px] hidden h-[calc(100vh-73px)] flex-col border-l border-border bg-card px-3 py-5 print:hidden lg:flex">
          <div className="mb-5 px-3">
            <p className="text-sm font-bold">{auth.displayName}</p>
            <p className="mt-1 text-xs text-muted-foreground">{roleLabels[auth.role]}</p>
          </div>
          <nav aria-label="ناوبری اصلی" className="flex flex-1 flex-col gap-1">
            {navItems}
          </nav>
          <div className="border-t border-border px-3 pt-4 text-xs leading-6 text-muted-foreground">
            سامانهٔ یکپارچهٔ مدیریت و برآورد گلخانه
          </div>
        </aside>
        <main className="min-w-0 px-4 py-5 sm:px-6 lg:px-8 lg:py-7">{children}</main>
      </div>
      <FloatingStaffChat />
      {logoutError && (
        <p
          role="alert"
          className="fixed bottom-4 left-4 z-50 rounded-lg bg-destructive px-4 py-3 text-sm text-destructive-foreground shadow-lg"
        >
          {logoutError}
        </p>
      )}
    </div>
  );
}

export function AccessDenied({ role }: { role: AppRole }) {
  return (
    <section className="mx-auto max-w-xl rounded-2xl border border-destructive/30 bg-card p-6 text-center">
      <h1 className="font-display text-xl font-bold text-destructive">دسترسی مجاز نیست</h1>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        نقش «{roleLabels[role]}» اجازهٔ ورود به این بخش را ندارد.
      </p>
    </section>
  );
}
