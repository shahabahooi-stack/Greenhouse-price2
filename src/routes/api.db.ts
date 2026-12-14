import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/db")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { bindings, ensureSchema, json, runQuery, loadModuleGrants, currentUser } =
          await import("@/integrations/store/server");
        const { DB } = await bindings();
        await ensureSchema(DB);
        const user = await currentUser(request, DB);
        if (!user) return json({ data: null, error: { message: "ابتدا وارد سامانه شوید." } }, 401);
        if (user.status === "suspended") {
          return json({ data: null, error: { message: "دسترسی این حساب فعال نیست." } }, 403);
        }
        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return json({ data: null, error: { message: "درخواست داده معتبر نیست." } }, 400);
        }
        if (typeof body !== "object" || body === null) {
          return json({ data: null, error: { message: "درخواست داده معتبر نیست." } }, 400);
        }
        const origin = request.headers.get("origin");
        if (origin) {
          try {
            if (new URL(origin).host !== new URL(request.url).host) {
              return json({ data: null, error: { message: "درخواست از منبع نامعتبر رد شد." } }, 403);
            }
          } catch {
            return json({ data: null, error: { message: "درخواست از منبع نامعتبر رد شد." } }, 403);
          }
        }
        // واگذاری‌های صریح ماژول از سوی مدیر، محدودیت نقش را برای همان بخش باز می‌کند.
        const grants = await loadModuleGrants(DB, user.id);
        // چند خواندن در یک درخواست: همان احراز هویت و همان سیاست هر جدول، فقط
        // سربار شبکهٔ هر کوئری حذف می‌شود.
        const batch = (body as { batch?: unknown }).batch;
        if (Array.isArray(batch)) {
          const results = [];
          for (const request of batch.slice(0, 30)) {
            results.push(await runQuery(request as never, user, DB, grants));
          }
          return json({ results });
        }
        const result = await runQuery(body as never, user, DB, grants);
        return json(result);
      },
    },
  },
});
