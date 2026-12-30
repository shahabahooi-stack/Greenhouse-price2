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
  Search,
  Settings,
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
import { cn } from "@/lib/utils";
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
  mobileLabel: string;
  items: PortalModule[];
  icon: typeof Calculator;
}[] = [
  { label: "میز کار", mobileLabel: "میز کار", items: ["workdesk", "dashboard"], icon: LayoutGrid },
  { label: "پروژه‌ها", mobileLabel: "پروژه‌ها", items: ["projects", "site-logs"], icon: FolderKanban },
  { label: "متره و ساخت", mobileLabel: "متره", items: ["calculator", "pricing"], icon: Calculator },
  { label: "مالی", mobileLabel: "مالی", items: ["ledger"], icon: WalletCards },
  { label: "نامه‌ها", mobileLabel: "نامه‌ها", items: ["letters"], icon: Mail },
  { label: "تأمین و لجستیک", mobileLabel: "تأمین", items: ["suppliers", "logistics"], icon: Store },
  { label: "پرسنل", mobileLabel: "پرسنل", items: ["attendance", "users", "account", "activity"], icon: Users },
];

// مدل سه‌بعدی سازه روت جدای /model است و در گروه «متره و ساخت» کنار متره می‌نشیند.
const MODEL_NAV_ITEM = { id: "model3d", label: "مدل سه‌بعدی سازه", icon: Rotate3D } as const;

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
  const [searchQuery, setSearchQuery] = useState("");
  const [mobileGroup, setMobileGroup] = useState<string | null>(null);
  const [recentItems, setRecentItems] = useState<{ id: string; title: string; module: "projects" | "letters" }[]>([]);
  const visibleNavigation = useMemo(
    () => navigation.filter((item) => canAccessModuleForUser(auth.role, item.id, auth.permissions)),
    [auth.role, auth.permissions],
  );
  const activeItem = navigation.find((item) => item.id === module) ?? navigation[0]!;
  const ActiveIcon = activeItem.icon;
  const activeGroup = navGroups.find((group) => group.items.includes(module))?.label ?? "پورتال";
  const activeGroupDef = navGroups.find((group) => group.label === activeGroup);
  const todayLabel = useMemo(
    () =>
      new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
        weekday: "long",
        day: "numeric",
        month: "long",
      }).format(new Date()),
    [],
  );

  const visibleGroups = useMemo(
    () =>
      navGroups
        .map((group) => ({
          ...group,
          items: group.items
            .map((id) => visibleNavigation.find((item) => item.id === id))
            .filter((item): item is (typeof navigation)[number] => Boolean(item)),
        }))
        .filter((group) => group.items.length > 0),
    [visibleNavigation],
  );

  const searchResults = useMemo(() => {
    const query = searchQuery.trim();
    if (!query) return [];
    return visibleNavigation.filter((item) => item.label.includes(query));
  }, [searchQuery, visibleNavigation]);

  useEffect(() => {
    let active = true;
    const projectsAllowed = visibleNavigation.some((item) => item.id === "projects");
    const lettersAllowed = visibleNavigation.some((item) => item.id === "letters");
    const loadRecent = async () => {
      const [projects, letters] = await Promise.allSettled([
        projectsAllowed ? Promise.resolve(supabase.from("projects").select("id,name").order("updated_at", { ascending: false }).limit(3)) : Promise.resolve(null),
        lettersAllowed ? Promise.resolve(supabase.from("official_letters").select("id,subject").order("created_at", { ascending: false }).limit(3)) : Promise.resolve(null),
      ]);
      const items: { id: string; title: string; module: "projects" | "letters" }[] = [];
      for (const [result, kind, field] of [[projects, "projects", "name"], [letters, "letters", "subject"]] as const) {
        if (result.status !== "fulfilled" || !result.value || result.value.error || !Array.isArray(result.value.data)) continue;
        for (const row of result.value.data as Record<string, unknown>[]) {
          if (typeof row.id === "string" && typeof row[field] === "string" && row[field]) {
            items.push({ id: row.id, title: row[field] as string, module: kind });
          }
        }
      }
      if (active) setRecentItems(items);
    };
    void loadRecent();
    return () => { active = false; };
  }, [visibleNavigation, auth.userId]);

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

  const groupTarget = (group: (typeof visibleGroups)[number]) =>
    group.items.find((item) => item.id === module)?.id ?? group.items[0]?.id;

  return (
    <div className={cn("portal-app min-h-screen text-foreground", mobileGroup && "portal-mobile-menu-open")} dir="rtl">
      {/* ریل آیکونی تیره و شناور — لبه راست در چیدمان راست‌چین */}
      <nav aria-label="گروه‌های اصلی سامانه" className="portal-rail print:hidden">
        <Link
          to="/"
          search={{ module: "workdesk" }}
          className="portal-rail-brand"
          aria-label="کیان کشت یاران توس — میز کار"
        >
          <img src="/icons/kk-emblem-192.png" alt="" className="size-6 object-contain" />
        </Link>
        <div className="portal-rail-items">
          {visibleGroups.map((group) => {
            const GroupIcon = group.icon;
            const target = groupTarget(group);
            const active = activeGroup === group.label;
            const className = cn("portal-rail-item", active && "is-active");
            const content = (
              <>
                <GroupIcon className="size-5" aria-hidden="true" />
                <span className="portal-rail-label">{group.label}</span>
              </>
            );
            return target ? (
              <Link key={group.label} to="/" search={{ module: target }} className={className} aria-current={active ? "page" : undefined}>
                {content}
              </Link>
            ) : (
              <Link key={group.label} to="/model" className={className} aria-current={active ? "page" : undefined}>
                {content}
              </Link>
            );
          })}
        </div>
        <div className="portal-rail-foot">
          <Link
            to="/"
            search={{ module: "account" }}
            className={cn("portal-rail-item", module === "account" && "is-active")}
            aria-label="تنظیمات حساب کاربری"
            aria-current={module === "account" ? "page" : undefined}
          >
            <Settings className="size-5" aria-hidden="true" />
            <span className="portal-rail-label">تنظیمات</span>
          </Link>
          <button type="button" onClick={() => void logout()} className="portal-rail-item" aria-label="خروج از سامانه">
            <LogOut className="size-5" aria-hidden="true" />
            <span className="portal-rail-label">خروج</span>
          </button>
        </div>
      </nav>

      {/* پنل ناوبری روشن */}
      <aside className="portal-navpanel print:hidden">
        <div className="portal-navpanel-user">
          {avatarInput}
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-extrabold leading-5">{displayName}</p>
            <p className="truncate text-[11px] text-muted-foreground">{roleLabels[auth.role]}</p>
          </div>
          <Link
            to="/"
            search={{ module: "account" }}
            className="portal-navpanel-account"
            aria-label="حساب کاربری من"
          >
            حساب من
          </Link>
        </div>

        <label className="portal-navpanel-search">
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="جست‌وجو در بخش‌های سامانه…"
            aria-label="جست‌وجو در بخش‌های سامانه"
          />
        </label>

        {searchQuery.trim() ? (
          <nav aria-label="نتایج جست‌وجو" className="portal-navpanel-scroll">
            <p className="portal-navpanel-section">نتایج جست‌وجو</p>
            {searchResults.length === 0 ? (
              <p className="px-2 py-1 text-xs text-muted-foreground">بخشی با این جست‌وجو پیدا نشد.</p>
            ) : (
              searchResults.map(({ id, label, icon: Icon }) => (
                <Link
                  key={id}
                  to="/"
                  search={{ module: id }}
                  className="portal-navpanel-item"
                  data-active={module === id}
                  aria-current={module === id ? "page" : undefined}
                  onClick={() => setSearchQuery("")}
                >
                  <span className="portal-navpanel-item-icon">
                    <Icon className="size-4" />
                  </span>
                  <span className="truncate">{label}</span>
                </Link>
              ))
            )}
          </nav>
        ) : (
          <nav aria-label="ناوبری اصلی" className="portal-navpanel-scroll">
            {activeGroupDef && (
              <div>
                <p className="portal-navpanel-section">{activeGroupDef.label}</p>
                {activeGroupDef.label === "متره و ساخت" && (
                  <Link to="/model" className="portal-navpanel-item">
                    <span className="portal-navpanel-item-icon">
                      <Rotate3D className="size-4" />
                    </span>
                    <span className="truncate">مدل سه‌بعدی سازه</span>
                  </Link>
                )}
                {activeGroupDef.items
                  .map((id) => visibleNavigation.find((item) => item.id === id))
                  .filter((item): item is (typeof navigation)[number] => Boolean(item))
                  .map(({ id, label, icon: Icon }) => (
                    <Link
                      key={id}
                      to="/"
                      search={{ module: id }}
                      className="portal-navpanel-item"
                      data-active={module === id}
                      aria-current={module === id ? "page" : undefined}
                    >
                      <span className="portal-navpanel-item-icon">
                        <Icon className="size-4" />
                      </span>
                      <span className="truncate">{label}</span>
                    </Link>
                  ))}
              </div>
            )}

            <p className="portal-navpanel-section portal-navpanel-section-spaced">همهٔ بخش‌ها</p>
            {visibleGroups.map((group) => {
              const GroupIcon = group.icon;
              const target = groupTarget(group);
              const content = (
                <>
                  <span className="portal-navpanel-item-icon">
                    <GroupIcon className="size-4" />
                  </span>
                  <span className="truncate flex-1">{group.label}</span>
                  <span className="portal-navpanel-count">
                    {group.items.length}
                  </span>
                </>
              );
              return target ? (
                <Link
                  key={group.label}
                  to="/"
                  search={{ module: target }}
                  className="portal-navpanel-item"
                  data-active={activeGroup === group.label}
                  aria-current={activeGroup === group.label ? "page" : undefined}
                >
                  {content}
                </Link>
              ) : (
                <Link key={group.label} to="/model" className="portal-navpanel-item">
                  {content}
                </Link>
              );
            })}

            {recentItems.length > 0 && (
              <section aria-label="پروژه‌ها و نامه‌های اخیر">
                <p className="portal-navpanel-section portal-navpanel-section-spaced">پروژه‌ها و نامه‌های اخیر</p>
                {recentItems.map((item) => (
                  <Link key={`${item.module}-${item.id}`} to="/" search={{ module: item.module }} className="portal-navpanel-item" title={`رفتن به فهرست ${item.module === "projects" ? "پروژه‌ها" : "نامه‌ها"}`}>
                    <span className="portal-navpanel-item-icon">{item.module === "projects" ? <FolderKanban className="size-4" /> : <Mail className="size-4" />}</span>
                    <span className="truncate">{item.title}</span>
                  </Link>
                ))}
              </section>
            )}

            <div className="portal-navpanel-foot">
              <p>سامانهٔ یکپارچهٔ مدیریت و برآورد گلخانه</p>
              <span className="portal-navpanel-version">v2.0</span>
            </div>
          </nav>
        )}
      </aside>

      {/* هدر موبایل */}
      <header className="portal-mobile-header print:hidden">
        <Link to="/" search={{ module: "workdesk" }} className="flex min-w-0 items-center gap-2">
          <img src="/icons/kk-emblem-192.png" alt="" className="h-8 w-14 object-contain" />
          <span className="truncate text-[13px] font-extrabold">کیان کشت یاران توس</span>
        </Link>
        <div className="flex items-center gap-2">
          <Link to="/" search={{ module: "account" }} className="portal-mobile-account" aria-label="حساب کاربری من">
            <Settings className="size-4" aria-hidden="true" />
          </Link>
          {avatarInput}
          <button type="button" onClick={() => void logout()} className="portal-logout" aria-label="خروج">
            <LogOut className="size-4" />
            <span className="hidden sm:inline">خروج</span>
          </button>
        </div>
      </header>

      {/* بازکردن گروه، تمام زیرصفحه‌های مجاز همان گروه را در موبایل نشان می‌دهد. */}
      {mobileGroup && (
        <nav aria-label={`بخش‌های ${mobileGroup}`} className="portal-mobile-subnav print:hidden">
          <div className="portal-mobile-subnav-head">
            <strong>{mobileGroup}</strong>
            <button type="button" onClick={() => setMobileGroup(null)} aria-label="بستن فهرست">بستن</button>
          </div>
          {visibleGroups.filter((group) => group.label === mobileGroup).map((group) => (
            <div key={group.label}>
              {group.items.map(({ id, label, icon: Icon }) => (
                <Link key={id} to="/" search={{ module: id }} className="portal-mobile-sublink" aria-current={module === id ? "page" : undefined} onClick={() => setMobileGroup(null)}>
                  <Icon className="size-4" aria-hidden="true" />{label}
                </Link>
              ))}
              {group.label === "متره و ساخت" && (
                <Link to="/model" className="portal-mobile-sublink" onClick={() => setMobileGroup(null)}>
                  <Rotate3D className="size-4" aria-hidden="true" />مدل سه‌بعدی سازه
                </Link>
              )}
            </div>
          ))}
        </nav>
      )}

      {/* نوار پایینی شناور موبایل */}
      <nav aria-label="گروه‌های اصلی سامانه" className="portal-bottombar print:hidden">
        {visibleGroups.map((group) => {
          const GroupIcon = group.icon;
          const active = activeGroup === group.label;
          return (
            <button key={group.label} type="button" className={cn("portal-bottombar-item", (active || mobileGroup === group.label) && "is-active")} aria-label={group.label} aria-expanded={mobileGroup === group.label} onClick={() => setMobileGroup((current) => current === group.label ? null : group.label)}>
              <GroupIcon className="size-5" aria-hidden="true" />
              <span>{group.mobileLabel}</span>
            </button>
          );
        })}
      </nav>

      <div className="portal-layout">
        <main className="portal-canvas min-w-0 flex-1">
          {isDemoModeEnabled && (
            <div role="status" className="portal-demo-banner print:hidden">
              پیش‌نمایش دمو: اطلاعات نمایشی و خالی هستند؛ ثبت و ذخیره‌سازی غیرفعال است.
            </div>
          )}
          <div className="portal-canvas-head">
            <div className="flex min-w-0 items-center gap-3">
              <span className="portal-canvas-icon">
                <ActiveIcon className="size-5" />
              </span>
              <div className="min-w-0">
                <p className="portal-eyebrow">پورتال مدیریت · {activeGroup}</p>
                <p className="portal-crumb truncate">{activeItem.label}</p>
              </div>
            </div>
            <span className="portal-chip">
              <CalendarDays className="size-3.5" />
              {todayLabel}
            </span>
          </div>
          {children}
        </main>
      </div>

      <FloatingStaffChat />
      {(logoutError || profilePhotoError) && (
        <p
          role="alert"
          className="fixed bottom-24 left-4 z-50 rounded-2xl bg-destructive px-4 py-3 text-sm text-destructive-foreground shadow-float lg:bottom-4"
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
