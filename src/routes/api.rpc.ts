import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/rpc")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const {
          bindings,
          ensureSchema,
          allocateLetterNumber,
          allocateProformaNumber,
          currentUser,
          effectiveAssignee,
          json,
        } = await import("@/integrations/store/server");
        const { DB } = await bindings();
        await ensureSchema(DB);
        const user = await currentUser(request, DB);
        if (!user || user.status === "suspended" || !user.role) {
          return json({ data: null, error: "ابتدا وارد سامانه شوید." }, 401);
        }
        const body = (await request.json().catch(() => null)) as
          | { name?: unknown; args?: Record<string, unknown> }
          | null;
        const name = typeof body?.name === "string" ? body.name : "";
        const args = body?.args ?? {};
        if (name === "allocate_letter_number") {
          const year = Number(args["p_year"]);
          const kind = String(args["p_kind"] ?? "internal");
          if (!Number.isInteger(year) || year < 1300 || year > 1600) {
            return json({ data: null, error: "سال نامه نامعتبر است." }, 400);
          }
          return json({ data: await allocateLetterNumber(kind, year, DB), error: null });
        }
        if (name === "allocate_proforma_number") {
          return json({ data: await allocateProformaNumber(DB), error: null });
        }
        if (name === "workdesk_effective_assignee") {
          const requested = typeof args["p_user"] === "string" ? args["p_user"] : user.id;
          return json({ data: await effectiveAssignee(DB, requested), error: null });
        }
        return json({ data: null, error: "تابع درخواستی پشتیبانی نمی‌شود." }, 400);
      },
    },
  },
});
