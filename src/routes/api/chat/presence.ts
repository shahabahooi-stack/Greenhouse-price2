import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/chat/presence")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { bindings, ensureSchema, currentUser } = await import("@/integrations/store/server");
        const { DB } = await bindings();
        await ensureSchema(DB);
        const user = await currentUser(request, DB);
        if (!user || user.status === "suspended") {
          return Response.json({ online: [] }, { status: 401 });
        }
        const body = (await request.json().catch(() => null)) as { action?: unknown } | null;
        const now = new Date().toISOString();
        if (body?.action === "leave") {
          await DB.prepare("DELETE FROM presence WHERE user_id = ?").bind(user.id).run();
        } else {
          await DB.prepare(
            `INSERT INTO presence (user_id, last_seen) VALUES (?, ?)
             ON CONFLICT(user_id) DO UPDATE SET last_seen = ?`,
          )
            .bind(user.id, now, now)
            .run();
        }
        const cutoff = new Date(Date.now() - 60_000).toISOString();
        await DB.prepare("DELETE FROM presence WHERE last_seen < ?").bind(cutoff).run();
        const online = await DB.prepare("SELECT user_id FROM presence WHERE last_seen >= ?")
          .bind(cutoff)
          .all<{ user_id: string }>();
        return Response.json({ online: (online.results ?? []).map((row) => row.user_id) });
      },
    },
  },
});
