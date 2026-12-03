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
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { registerAppServiceWorker } from "../lib/pwa-register";
import { supabase } from "@/integrations/supabase/client";
import { PortalAuthProvider, type PortalAuth } from "@/components/portal/auth-context";
import { CustomCursor } from "@/components/CustomCursor";
import {
  defaultModulePermissions,
  defaultRecordPermissions,
  isAccessModule,
} from "@/integrations/supabase/roles";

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
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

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
    const publicPaths = [
      "/login",
      // Public introduction page for the Kian Kesht platform.
      "/kiankesht",
      "/.lovable/oauth/consent",
      "/.well-known/oauth-protected-resource",
    ];
    if (publicPaths.includes(location.pathname) || location.pathname.startsWith("/api/")) {
      return { portalAuth: null };
    }

    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) {
      console.error("Unable to read the current Supabase session.", sessionError);
      throw new Error("وضعیت ورود بررسی نشد؛ صفحه را تازه‌سازی کنید.");
    }
    if (!sessionData.session) {
      throw redirect({ to: "/login", search: { next: location.href } });
    }

    const { data: assignment, error: roleError } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", sessionData.session.user.id)
      .maybeSingle();
    if (roleError) {
      console.error("Unable to read the current user's role.", roleError);
      throw new Error("نقش سازمانی بارگیری نشد؛ اتصال دیتابیس را بررسی کنید.");
    }
    if (!assignment) {
      throw redirect({ to: "/login", search: { next: location.href, reason: "role" } });
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("display_name,status,avatar_path")
      .eq("user_id", sessionData.session.user.id)
      .maybeSingle();
    if (profileError) {
      console.error("Unable to read the current user's profile.", profileError);
      throw new Error("وضعیت پرسنلی بارگیری نشد؛ اتصال دیتابیس را بررسی کنید.");
    }
    if (profile?.status === "suspended") {
      throw redirect({ to: "/login", search: { next: location.href, reason: "suspended" } });
    }

    const { data: permissionRows, error: permissionError } = await supabase
      .from("user_module_permissions")
      .select("module,allowed,can_edit,can_delete")
      .eq("user_id", sessionData.session.user.id);
    if (permissionError) {
      console.error("Unable to read the current user's module permissions.", permissionError);
      throw new Error("دسترسی‌های سامانه بارگیری نشد؛ صفحه را تازه‌سازی کنید.");
    }
    const permissions = defaultModulePermissions(assignment.role);
    const recordPermissions = defaultRecordPermissions();
    for (const permission of permissionRows ?? []) {
      if (isAccessModule(permission.module)) {
        permissions[permission.module] = permission.allowed;
        recordPermissions[permission.module] = {
          edit: permission.can_edit,
          delete: permission.can_delete,
        };
      }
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

    return {
      portalAuth: {
        userId: sessionData.session.user.id,
        email: sessionData.session.user.email ?? "",
        displayName: profile?.display_name || sessionData.session.user.email || "",
        role: assignment.role,
        permissions,
        recordPermissions,
        profilePhoto,
      },
    };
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
      { name: "theme-color", content: "#4a6b2a" },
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

  useEffect(() => {
    registerAppServiceWorker();
  }, []);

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
