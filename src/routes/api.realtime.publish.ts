import { createFileRoute } from "@tanstack/react-router";
import { bindings, currentUser, json, realtimeBinding } from "@/integrations/store/server";
// @ts-ignore
import { publishRealtime } from "../../freebuff-realtime/server.js";

export const Route = createFileRoute("/api/realtime/publish")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { DB } = await bindings();
        const user = await currentUser(request, DB);
        if (!user) return json({ error: "ابتدا وارد سامانه شوید." }, 401);
        if (user.status === "suspended") return json({ error: "دسترسی این حساب فعال نیست." }, 403);

        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return json({ error: "درخواست معتبر نیست." }, 400);
        }
        const payload = (body && typeof body === "object" ? body : {}) as { room?: unknown; event?: unknown; data?: unknown };
        const room = typeof payload.room === "string" ? payload.room : "staff-chat";
        const event = typeof payload.event === "string" ? payload.event : null;
        if (!event || !/^staff-chat(?::[A-Za-z0-9_./:-]{1,80})?$/.test(room)) {
          return json({ error: "پارامترهای انتشار نامعتبرند." }, 400);
        }

        const originHeader = request.headers.get("origin");
        if (originHeader) {
          try {
            if (new URL(originHeader).host !== new URL(request.url).host) {
              return json({ error: "درخواست از منبع نامعتبر رد شد." }, 403);
            }
          } catch {
            return json({ error: "درخواست از منبع نامعتبر رد شد." }, 403);
          }
        }

        const env = { REALTIME: await realtimeBinding() } as { REALTIME: unknown };
        try {
          await publishRealtime(env as never, { room, event, data: payload.data ?? null });
          return json({ ok: true });
        } catch (cause) {
          console.error("Unable to publish realtime event.", cause);
          return json({ error: "انتشار رویداد انجام نشد." }, 503);
        }
      },
    },
  },
});