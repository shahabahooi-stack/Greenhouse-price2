import { createFileRoute } from "@tanstack/react-router";
import { bindings, currentUser, json, realtimeBinding, envValue } from "@/integrations/store/server";
// @ts-ignore
import { createRealtimeTicket } from "../../freebuff-realtime/server.js";

export const Route = createFileRoute("/api/realtime/ticket")({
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
        const room = typeof body === "object" && body !== null ? (body as { room?: unknown }).room : undefined;
        if (typeof room !== "string" || !/^staff-chat(?::[A-Za-z0-9_./:-]{1,80})?$/.test(room)) {
          return json({ error: "اتاق نامعتبر است." }, 400);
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
        const configuredOrigin = await envValue("APP_ORIGIN");
        const requestOrigin = new URL(request.url).origin;
        const origin = configuredOrigin ?? requestOrigin;

        try {
          const ticket = await createRealtimeTicket(env as never, {
            room,
            userId: user.id,
            origin,
            publish: false,
            presence: true,
            ttlSeconds: 300,
          });
          return json(ticket, 200);
        } catch (cause) {
          console.error("Unable to mint realtime ticket.", cause);
          return json({ error: "صدور دسترسی چت انجام نشد." }, 503);
        }
      },
    },
  },
});