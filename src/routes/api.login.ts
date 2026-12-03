import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/login")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const { handlePortalLogin } = await import("@/integrations/supabase/portal.server");
          return await handlePortalLogin(request);
        } catch (cause) {
          console.error("Portal login request failed.", cause);
          const missingSupabaseConfiguration =
            cause instanceof Error &&
            cause.message.includes("Missing Supabase environment variable");
          return Response.json(
            {
              error: missingSupabaseConfiguration
                ? "اتصال Supabase برای ورود کامل تنظیم نشده است؛ مدیر سامانه باید تنظیمات احراز هویت را در Secrets بررسی کند."
                : "سرویس ورود موقتاً در دسترس نیست؛ لطفاً کمی بعد دوباره تلاش کنید.",
            },
            {
              status: missingSupabaseConfiguration ? 503 : 502,
              headers: { "Cache-Control": "no-store" },
            },
          );
        }
      },
    },
  },
});
