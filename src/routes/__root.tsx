import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
  redirect,
} from "@tanstack/react-router";
import { type ReactNode } from "react";

import appCss from "../styles.css?url";
import { supabase, selectBatch } from "@/integrations/store/client";
import { PortalAuthProvider, type PortalAuth } from "@/components/portal/auth-context";
import { CustomCursor } from "@/components/CustomCursor";
import { defaultModulePermissions, defaultRecordPermissions, isAccessModule, type AppRole } from "@/integrations/supabase/roles";
import {
  DEMO_DISPLAY_NAME,
  DEMO_USER_EMAIL,
  DEMO_USER_ID,
  hasDemoSession,
  isDemoModeEnabled,
} from "@/lib/demo-mode";

// Cache the portal auth derived from a session so navigating between modules/search params
// does not re-run the (slow) beforeLoad database queries on every click.
let cachedPortalAuth: { token: string; portalAuth: PortalAuth } | null = null;

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            search={{ module: "dashboard" }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{
  queryClient: QueryClient;
  portalAuth?: PortalAuth | null;
}>()({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const publicPaths = ["/login", "/model"];
    if (publicPaths.includes(location.pathname) || location.pathname.startsWith("/api/")) {
      return { portalAuth: null };
    }

    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) {
      console.error("Unable to read the current Supabase session.", sessionError);
      throw new Error("وضعیت ورود بررسی نشد؛ صفحه را تازه‌سازی کنید.");
    }
    if (!sessionData.session) {
      // صفحهٔ اول بدون ورود فقط صفحهٔ ورود سامانه است؛ بقیهٔ مسیرها به ورود می‌روند.
      if (location.pathname === "/") return { portalAuth: null };
      throw redirect({ to: "/login", search: { next: location.href } });
    }

    // حالت دمو (فقط پیش‌نمایش توسعه): کاربر مدیر ساختگی با داده‌های خالی.
    if (isDemoModeEnabled && hasDemoSession()) {
      return {
        portalAuth: {
          userId: DEMO_USER_ID,
          email: DEMO_USER_EMAIL,
          displayName: DEMO_DISPLAY_NAME,
          role: "admin" as AppRole,
          permissions: defaultModulePermissions("admin"),
          recordPermissions: defaultRecordPermissions(),
          profilePhoto: "",
        },
      };
    }

    // Reuse the derived auth for the same session instead of re-querying on every navigation.
    if (cachedPortalAuth && cachedPortalAuth.token === sessionData.session.access_token) {
      return { portalAuth: cachedPortalAuth.portalAuth };
    }

    const [roleResult, profileResult, permissionResult] = await selectBatch([
      supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", sessionData.session.user.id)
        .maybeSingle(),
      supabase
        .from("profiles")
        .select("display_name,status,avatar_path")
        .eq("user_id", sessionData.session.user.id)
        .maybeSingle(),
      supabase
        .from("user_module_permissions")
        .select("module,allowed")
        .eq("user_id", sessionData.session.user.id),
    ]);
    const assignment = Array.isArray(roleResult.data)
      ? (roleResult.data[0] as { role: AppRole } | null)
      : (roleResult.data as { role: AppRole } | null);
    const roleError = roleResult.error;
    if (roleError) {
      console.error("Unable to read the current user's role.", roleError);
      throw new Error("نقش سازمانی بارگیری نشد؛ اتصال دیتابیس را بررسی کنید.");
    }
    if (!assignment) {
      throw redirect({ to: "/login", search: { next: location.href, reason: "role" } });
    }

    const profile = Array.isArray(profileResult.data)
      ? (profileResult.data[0] as { display_name?: string | null; status?: string | null; avatar_path?: string | null } | null)
      : (profileResult.data as { display_name?: string | null; status?: string | null; avatar_path?: string | null } | null);
    const profileError = profileResult.error;
    if (profileError) {
      console.error("Unable to read the current user's profile.", profileError);
      throw new Error("وضعیت پرسنلی بارگیری نشد؛ اتصال دیتابیس را بررسی کنید.");
    }
    if (profile?.status === "suspended") {
      throw redirect({ to: "/login", search: { next: location.href, reason: "suspended" } });
    }

    const permissionRows = permissionResult.data as { module?: string; allowed?: boolean }[] | null;
    const permissionError = permissionResult.error;
    if (permissionError) {
      console.error("Unable to read the current user's module permissions.", permissionError);
      throw new Error("دسترسی‌های سامانه بارگیری نشد؛ صفحه را تازه‌سازی کنید.");
    }
    const permissions = defaultModulePermissions(assignment.role);
    for (const permission of permissionRows ?? []) {
      const module = permission?.module;
      if (!module || !isAccessModule(module)) continue;
      permissions[module as keyof typeof permissions] = permission.allowed === true;
    }

    const legacyPhoto = sessionData.session.user.user_metadata?.["profile_photo"];
    let profilePhoto =
      typeof legacyPhoto === "string" && legacyPhoto.startsWith("data:image/") ? legacyPhoto : "";
    if (profile?.avatar_path) {
      const { data: photo, error: photoError } = await supabase.storage
        .from("profile-photos")
        .createSignedUrl(profile.avatar_path, 60 * 60 * 24);
      if (photoError) {
        console.error("Unable to create the current user's profile photo URL.", photoError);
      } else {
        profilePhoto = photo.signedUrl;
      }
    }

    const portalAuth: PortalAuth = {
      userId: sessionData.session.user.id,
      email: sessionData.session.user.email ?? "",
      displayName: profile?.display_name || sessionData.session.user.email || "",
      role: assignment.role,
      permissions,
      recordPermissions: defaultRecordPermissions(),
      profilePhoto,
    };
    cachedPortalAuth = { token: sessionData.session.access_token, portalAuth };
    return { portalAuth };
  },
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "دستیار گلخانه" },
      { name: "description", content: "برآورد متره و قیمت گلخانه" },
      { name: "author", content: "کیان کشت یاران توس" },
      { property: "og:title", content: "دستیار گلخانه" },
      { property: "og:description", content: "برآورد متره و قیمت گلخانه" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "theme-color", content: "#f4f6f1" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "دستیار گلخانه" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Estedad:wght@500;700;800&family=Vazirmatn:wght@400;500;600;700&display=swap",
      },
      { rel: "icon", href: "/kk-favicon.png", type: "image/png" },
      { rel: "shortcut icon", href: "/kiankesht.ico" },
      { rel: "manifest", href: "/manifest.webmanifest?v=3" },
      { rel: "apple-touch-icon", href: "/icons/kk-emblem-192.png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="fa" dir="rtl">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const { portalAuth } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <PortalAuthProvider value={portalAuth ?? null}>
        {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
        <CustomCursor />
        <Outlet />
      </PortalAuthProvider>
    </QueryClientProvider>
  );
}
