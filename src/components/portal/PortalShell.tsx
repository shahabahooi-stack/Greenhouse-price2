import { useEffect, useMemo, useState, type ChangeEvent, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  Calculator,
  CalendarDays,
  ChartNoAxesCombined,
  ClipboardList,
  FileSearch,
  FolderKanban,
  LayoutGrid,
  LogOut,
  Mail,
  Rotate3D,
  Sparkles,
  Store,
  Tags,
  Truck,
  UserRound,
  Users,
  WalletCards,
} from "lucide-react";
import { supabase } from "@/integrations/store/client";
import {
  canAccessModuleForUser,
  roleLabels,
  type AppRole,
  type PortalModule,
} from "@/integrations/supabase/roles";
import type { PortalAuth } from "./auth-context";
import { FloatingStaffChat, saveProfilePhoto } from "./PortalModules";
import { isDemoModeEnabled } from "@/lib/demo-mode";
import "../../portal-mobile-groups.css";

const navigation: { id: PortalModule; label: string; icon: typeof Calculator }[] = [
  { id: "account", label: "حساب کاربری من", icon: UserRound },
  { id: "workdesk", label: "میز کار من", icon: LayoutGrid },
  { id: "attendance", label: "حضور و غیاب و مرخصی", icon: CalendarDays },
  { id: "dashboard", label: "داشبورد و گزارش‌ها", icon: ChartNoAxesCombined },
  { id: "calculator", label: "متره و محاسبات", icon: Calculator },
  { id: "projects", label: "پروژه‌ها و کارفرمایان", icon: FolderKanban },
  { id: "pricing", label: "مدیریت قیمت‌های پایه", icon: Tags },
  { id: "users", label: "کاربران و پرسنل", icon: Users },
  { id: "logistics", label: "لجستیک و بارگیری", icon: Truck },
  { id: "site-logs", label: "گزارش روزانهٔ کارگاه", icon: ClipboardList },
  { id: "ledger", label: "مالی و حسابداری شرکت", icon: WalletCards },
  { id: "suppliers", label: "تأمین‌کنندگان و استعلام", icon: Store },
  { id: "letters", label: "نامه‌های اداری", icon: Mail },
  { id: "activity", label: "ممیزی و رصد فعالیت‌ها", icon: FileSearch },
];

const navGroups: {
  label: string;
  items: PortalModule[];
  icon: typeof Calculator;
  showModel?: boolean;
}[] = [
  { label: "میز کار", items: ["workdesk", "dashboard"], icon: LayoutGrid },
  { label: "پروژه و متره", items: ["projects", "calculator", "pricing"], icon: FolderKanban },
  { label: "طراحی سازه و سه‌بعدی", items: ["site-logs"], icon: Rotate3D, showModel: true },
  { label: "مالی", items: ["ledger"], icon: WalletCards },
  { label: "لجستیک", items: ["logistics", "suppliers"], icon: Truck },
  { label: "پرسنل و اسناد", items: ["attendance", "letters", "users", "activity"], icon: Users },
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
  const [displayName, setDisplayName] = useState(auth.displayName);
  const [profilePhoto, setProfilePhoto] = useState(auth.profilePhoto ?? "");
  const [profilePhotoBusy, setProfilePhotoBusy] = useState(false);
  const [profilePhotoError, setProfilePhotoError] = useState("");
  const visibleNavigation = useMemo(
    () => navigation.filter((item) => canAccessModuleForUser(auth.role, item.id, auth.permissions)),
    [auth.role, auth.permissions],
  );
  const activeItem = navigation.find((item) => item.id === module) ?? navigation[0]!;
  const ActiveIcon = activeItem.icon;
  const activeGroup =
    module === "account"
      ? "حساب کاربری"
      : (navGroups.find((group) => group.items.includes(module))?.label ?? "پورتال");
  const todayLabel = useMemo(
    () =>
      new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
        weekday: "long",
        day: "numeric",
        month: "long",
      }).format(new Date()),
    [],
  );

  useEffect(() => {
    setProfilePhoto(auth.profilePhoto ?? "");
  }, [auth.profilePhoto]);

  useEffect(() => {
    setDisplayName(auth.displayName);
  }, [auth.displayName]);

  useEffect(() => {
    const updateName = (event: Event) => {
      if (event instanceof CustomEvent && typeof event.detail === "string") {
        setDisplayName(event.detail);
      }
    };
    window.addEventListener("portal-profile-name-updated", updateName);
    return () => window.removeEventListener("portal-profile-name-updated", updateName);
  }, []);

  useEffect(() => {
    const updatePhoto = (event: Event) => {
      if (event instanceof CustomEvent && typeof event.detail === "string") {
        setProfilePhoto(event.detail);
      }
    };
    window.addEventListener("portal-profile-photo-updated", updatePhoto);
    return () => window.removeEventListener("portal-profile-photo-updated", updatePhoto);
  }, []);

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

  async function updateProfilePhoto(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    setProfilePhotoError("");
    setProfilePhotoBusy(true);
    try {
      const signedPhoto = await saveProfilePhoto(file, auth.userId);
      setProfilePhoto(signedPhoto);
      window.dispatchEvent(
        new CustomEvent("portal-profile-photo-updated", { detail: signedPhoto }),
      );
    } catch (cause) {
      console.error("Unable to save the portal user's profile photo.", cause);
      setProfilePhotoError(
        cause instanceof Error ? cause.message : "ذخیرهٔ تصویر پرسنلی انجام نشد.",
      );
    } finally {
      setProfilePhotoBusy(false);
    }
  }

  const avatarInput = (
    <label className="portal-avatar" title="برای تغییر تصویر پرسنلی کلیک کنید">
      {profilePhoto ? (
        <img src={profilePhoto} alt="" className="size-full object-cover" />
      ) : (
        <span aria-hidden="true">{displayName.slice(0, 1) || "؟"}</span>
      )}
      <input
        type="file"
        accept="image/*"
        aria-label="تغییر تصویر پرسنلی"
        disabled={profilePhotoBusy}
        onChange={(event) => void updateProfilePhoto(event)}
        className="absolute inset-0 size-full cursor-pointer opacity-0"
      />
    </label>
  );

  return (
    <div className="portal-app min-h-screen text-foreground" dir="rtl">
      <header className="portal-header sticky top-0 z-40 print:hidden">
        <div className="mx-auto flex h-16 max-w-[1680px] items-center justify-between gap-3 px-3 sm:px-5">
          <Link
            to="/"
            search={{ module: "workdesk" }}
            className="portal-brand flex min-w-0 items-center gap-2.5"
          >
            <span className="portal-brand-mark">
              <img
                src="/icons/kk-emblem-192.png"
                alt="کیان کشت یاران توس"
                className="h-8 w-16 object-contain"
              />
            </span>
            <span className="hidden min-w-0 sm:block">
              <span className="portal-brand-eyebrow">MANAGEMENT PORTAL</span>
              <span className="portal-brand-name truncate">کیان کشت یاران توس</span>
            </span>
          </Link>

          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <span className="portal-status hidden md:inline-flex">
              <span className="portal-status-dot" />
              سامانهٔ فعال
            </span>
            {avatarInput}
            <Link
              to="/"
              search={{ module: "account" }}
              aria-label="حساب کاربری من"
              className="flex min-w-0 flex-col rounded-xl px-1.5 py-0.5 text-right leading-tight transition-colors hover:bg-secondary/60"
            >
              <p className="max-w-24 truncate text-[13px] font-bold leading-5 sm:max-w-44">
                {displayName}
              </p>
              <p className="text-[11px] text-muted-foreground">{roleLabels[auth.role]}</p>
            </Link>
            <button type="button" onClick={() => void logout()} className="portal-logout">
              <LogOut className="size-3.5" />
              <span className="hidden sm:inline">خروج</span>
            </button>
          </div>
        </div>
        <nav
          aria-label="بخش‌های پورتال"
          className="portal-mobile-nav portal-mobile-groups lg:hidden"
        >
          <div className="portal-mobile-tools">
            <Link
              to="/"
              search={{ module: "account" }}
              aria-current={module === "account" ? "page" : undefined}
              className="portal-mobile-tool"
              data-active={module === "account"}
            >
              <UserRound className="size-4 shrink-0" />
              <span>حساب کاربری من</span>
            </Link>
          </div>
          <div className="portal-mobile-group-grid">
            {navGroups.map((group) => {
              const items = group.items
                .map((id) => visibleNavigation.find((item) => item.id === id))
                .filter((item): item is (typeof navigation)[number] => Boolean(item));
              if (items.length === 0 && !group.showModel) return null;
              const GroupIcon = group.icon;
              return (
                <details
                  key={group.label}
                  className="portal-mobile-group"
                  open={activeGroup === group.label}
                >
                  <summary className="portal-mobile-group-heading">
                    <GroupIcon className="size-4 shrink-0" aria-hidden="true" />
                    <span>{group.label}</span>
                    <span className="portal-mobile-group-count" aria-label={`${items.length + (group.showModel ? 1 : 0)} بخش`}>
                      {items.length + (group.showModel ? 1 : 0)}
                    </span>
                  </summary>
                  <div className="portal-mobile-group-links">
                    {group.showModel && (
                      <Link to="/model" className="portal-mobile-link">
                        <Rotate3D className="size-4 shrink-0" />
                        <span>مدل سه‌بعدی سازه</span>
                      </Link>
                    )}
                    {items.map(({ id, label, icon: Icon }) => (
                      <Link
                        key={id}
                        to="/"
                        search={{ module: id }}
                        aria-current={module === id ? "page" : undefined}
                        className="portal-mobile-link"
                        data-active={module === id}
                      >
                        <Icon className="size-4 shrink-0" />
                        <span>{label}</span>
                      </Link>
                    ))}
                  </div>
                </details>
              );
            })}
          </div>
        </nav>
      </header>

      <div className="relative z-10 mx-auto flex max-w-[1680px] gap-5 lg:px-5 lg:pt-5">
        <aside className="portal-sidebar sticky top-[84px] mb-5 hidden max-h-[calc(100vh-104px)] w-[276px] shrink-0 flex-col p-2.5 lg:flex print:hidden">
          <div className="portal-sidebar-user">
            <span className="portal-sidebar-avatar">
              {profilePhoto ? (
                <img src={profilePhoto} alt="" className="size-full object-cover" />
              ) : (
                displayName.slice(0, 1) || "؟"
              )}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[12.5px] font-bold text-white">{displayName}</p>
              <p className="truncate text-[10.5px] text-white/75">{roleLabels[auth.role]}</p>
            </div>
            <Sparkles className="portal-sidebar-badge size-4" />
          </div>

          <nav
            aria-label="ناوبری اصلی"
            className="portal-nav-scroll mt-1 flex flex-1 flex-col overflow-y-auto pb-0.5"
          >
            {navGroups.map((group) => {
              const items = group.items
                .map((id) => visibleNavigation.find((item) => item.id === id))
                .filter((item): item is (typeof navigation)[number] => Boolean(item));
              if (items.length === 0 && !group.showModel) return null;
              return (
                <div key={group.label} className="flex flex-col gap-0.5">
                  <p className="portal-nav-section">{group.label}</p>
                  {group.showModel && (
                    <Link to="/model" className="portal-nav-item">
                      <span className="portal-nav-icon">
                        <Rotate3D className="size-4" />
                      </span>
                      <span className="truncate">مدل سه‌بعدی سازه</span>
                    </Link>
                  )}
                  {items.map(({ id, label, icon: Icon }) => (
                    <Link
                      key={id}
                      to="/"
                      search={{ module: id }}
                      aria-current={module === id ? "page" : undefined}
                      className="portal-nav-item"
                      data-active={module === id}
                    >
                      <span className="portal-nav-icon">
                        <Icon className="size-4" />
                      </span>
                      <span className="truncate">{label}</span>
                    </Link>
                  ))}
                </div>
              );
            })}
          </nav>

          <div className="portal-sidebar-foot">
            <p className="text-[9.5px] leading-4 text-white/60">
              سامانهٔ یکپارچهٔ مدیریت و برآورد گلخانه
            </p>
            <span className="portal-version">v2.0</span>
          </div>
        </aside>

        <main className="portal-canvas min-w-0 flex-1 px-3 pb-10 pt-4 sm:px-5 lg:px-0 lg:pt-0">
          {isDemoModeEnabled && (
            <div role="status" className="mb-3 rounded-xl border border-amber-400 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-900 print:hidden">
              پیش‌نمایش دمو: اطلاعات نمایشی و خالی هستند؛ ثبت و ذخیره‌سازی غیرفعال است.
            </div>
          )}
          <div className="portal-canvas-head">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="portal-canvas-icon">
                <ActiveIcon className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="portal-eyebrow">پورتال مدیریت · {activeGroup}</p>
                <p className="portal-crumb truncate">{activeItem.label}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="portal-chip">
                <CalendarDays className="size-3.5" />
                {todayLabel}
              </span>
            </div>
          </div>
          {children}
        </main>
      </div>

      <FloatingStaffChat />
      {(logoutError || profilePhotoError) && (
        <p
          role="alert"
          className="fixed bottom-4 left-4 z-50 rounded-2xl bg-destructive px-4 py-3 text-sm text-destructive-foreground shadow-float"
        >
          {logoutError || profilePhotoError}
        </p>
      )}
    </div>
  );
}

export function AccessDenied({ role }: { role: AppRole }) {
  return (
    <section className="mx-auto max-w-xl rounded-3xl border border-destructive/25 bg-card p-8 text-center shadow-card">
      <h1 className="font-display text-xl font-bold text-destructive">دسترسی مجاز نیست</h1>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        نقش «{roleLabels[role]}» اجازهٔ ورود به این بخش را ندارد.
      </p>
    </section>
  );
}
