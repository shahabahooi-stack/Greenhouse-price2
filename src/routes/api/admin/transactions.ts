import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

const requestSchema = z.object({
  token: z.string().min(1).max(10_000),
  action: z.enum(["delete", "update"]),
  id: z.string().uuid(),
  patch: z.record(z.string(), z.unknown()).optional(),
});

const transactionPatchSchema = z
  .object({
    tx_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    direction: z.enum(["in", "out"]).optional(),
    is_official: z.boolean().optional(),
    amount_rial: z.number().int().positive().optional(),
    method: z.enum(["cash", "card", "transfer", "cheque"]).optional(),
    reference_no: z.string().max(200).optional(),
    cheque_due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    counterparty: z.string().max(200).optional(),
    counterparty_type: z.enum(["customer", "supplier", "other"]).optional(),
    category: z.enum(["materials", "labor", "transport", "install", "other"]).optional(),
    description: z.string().max(5000).optional(),
  })
  .strict()
  .refine((patch) => Object.keys(patch).length > 0);

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export const Route = createFileRoute("/api/admin/transactions")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let payload: unknown;
        try {
          payload = await request.json();
        } catch {
          return json({ error: "درخواست معتبر نیست." }, 400);
        }

        const parsed = requestSchema.safeParse(payload);
        if (!parsed.success) return json({ error: "اطلاعات عملیات معتبر نیست." }, 400);
        const { token, action, id, patch } = parsed.data;

        const url = process.env["SUPABASE_URL"];
        const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
        if (!url || !key) {
          console.error("Supabase authentication configuration is missing.");
          return json({ error: "احراز هویت موقتاً در دسترس نیست." }, 503);
        }

        const userClient = createClient(url, key, {
          auth: { persistSession: false, autoRefreshToken: false },
          global: { headers: { Authorization: `Bearer ${token}`, apikey: key } },
        });
        const { data: userData, error: userError } = await userClient.auth.getUser();
        if (userError || !userData.user) return json({ error: "نشست معتبر نیست؛ دوباره وارد شوید." }, 401);

        const { authorizePortalUser } = await import("@/integrations/supabase/portal.server");
        const authorization = await authorizePortalUser(
          new Request(request.url, { headers: { Authorization: `Bearer ${token}` } }),
        );
        if (!authorization.ok) return authorization.response;

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        if (authorization.role !== "admin") {
          const { data: permission, error: permissionError } = await supabaseAdmin
            .from("user_module_permissions")
            .select("allowed,can_edit,can_delete")
            .eq("user_id", authorization.user.id)
            .eq("module", "ledger")
            .maybeSingle();
          if (permissionError) {
            console.error("Unable to check the user's finance record permission.", permissionError);
            return json({ error: "دسترسی کاربر بررسی نشد." }, 503);
          }
          const allowed = action === "update" ? permission?.can_edit : permission?.can_delete;
          if (!permission?.allowed || !allowed) {
            return json({ error: "مدیر سامانه دسترسی ویرایش یا حذف این بخش را به شما نداده است." }, 403);
          }
        }

        if (action === "update") {
          const validatedPatch = transactionPatchSchema.safeParse(patch);
          if (!validatedPatch.success) {
            return json({ error: "فیلدهای ویرایش سند معتبر نیستند." }, 400);
          }
          const { data: current, error: readError } = await supabaseAdmin
            .from("project_transactions")
            .select("id,voided_at")
            .eq("id", id)
            .maybeSingle();
          if (readError) {
            console.error("Unable to read the transaction before editing.", readError);
            return json({ error: "سند برای ویرایش بارگیری نشد." }, 503);
          }
          if (!current) return json({ error: "سند موردنظر پیدا نشد." }, 404);
          if (current.voided_at) return json({ error: "سند ابطال‌شده قابل ویرایش نیست." }, 409);

          const { data: updated, error: updateError } = await supabaseAdmin
            .from("project_transactions")
            .update(
              Object.fromEntries(
                Object.entries(validatedPatch.data).filter(([, value]) => value !== undefined),
              ) as Database["public"]["Tables"]["project_transactions"]["Update"],
            )
            .eq("id", id)
            .select("id")
            .maybeSingle();
          if (updateError) {
            console.error("Unable to update a finance transaction.", updateError);
            return json({ error: "ویرایش سند مالی انجام نشد." }, 500);
          }
          if (!updated) return json({ error: "سند موردنظر پیدا نشد." }, 404);

          const { error: auditError } = await supabaseAdmin.from("activity_logs").insert({
            actor_id: authorization.user.id,
            actor_email: authorization.user.email ?? "",
            action: "transaction_updated",
            entity_type: "project_transaction",
            entity_id: id,
            details: { changed_fields: Object.keys(validatedPatch.data) },
          });
          if (auditError) console.error("Unable to record transaction edit.", auditError);
          return json({ success: true });
        }

        const { data: current, error: readError } = await supabaseAdmin
          .from("project_transactions")
          .select("id,attachment_paths")
          .eq("id", id)
          .maybeSingle();
        if (readError) {
          console.error("Unable to read the transaction before deletion.", readError);
          return json({ error: "سند برای حذف بارگیری نشد." }, 503);
        }
        if (!current) return json({ error: "سند موردنظر پیدا نشد." }, 404);

        const { data: deleted, error: deleteError } = await supabaseAdmin
          .from("project_transactions")
          .delete()
          .eq("id", id)
          .select("id")
          .maybeSingle();
        if (deleteError) {
          console.error("Unable to permanently delete a finance transaction.", deleteError);
          return json({ error: "حذف قطعی سند انجام نشد." }, 500);
        }
        if (!deleted) return json({ error: "سند موردنظر پیدا نشد." }, 404);

        let attachmentsRemoved = true;
        if (current.attachment_paths.length > 0) {
          const { error: attachmentError } = await supabaseAdmin.storage
            .from("finance-docs")
            .remove(current.attachment_paths);
          if (attachmentError) {
            attachmentsRemoved = false;
            console.error("Unable to remove attachments for a deleted transaction.", attachmentError);
          }
        }
        const { error: auditError } = await supabaseAdmin.from("activity_logs").insert({
          actor_id: authorization.user.id,
          actor_email: authorization.user.email ?? "",
          action: "transaction_hard_deleted",
          entity_type: "project_transaction",
          entity_id: id,
        });
        if (auditError) console.error("Unable to record transaction deletion.", auditError);

        return json({ success: true, attachmentsRemoved });
      },
    },
  },
});
