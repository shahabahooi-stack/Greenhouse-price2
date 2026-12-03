import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";

const BUCKETS = new Set(["finance-docs", "site-log-photos"]);
const PATH_RE = /^[A-Za-z0-9_-]+(\/[A-Za-z0-9_.-]+){1,3}$/;
const TASK_ATTACHMENT_EXTENSIONS = new Set([
  "jpg", "jpeg", "png", "webp", "gif", "heic", "heif", "pdf",
  "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "csv", "odt", "ods", "odp", "rtf",
]);
const MAX = 10 * 1024 * 1024;

// The token travels in the body, not a header: the preview host adds large cookies and
// an extra Authorization header pushes requests over its header limit (HTTP 431).
function userClient(token: unknown) {
  if (typeof token !== "string" || !token) return null;
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  const url = process.env["SUPABASE_URL"];
  if (!key || !url) throw new Error("Supabase authentication configuration is missing.");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}`, apikey: key } },
  });
}

function check(bucket: unknown, path: unknown): string | null {
  if (typeof bucket !== "string" || !BUCKETS.has(bucket)) return "bucket";
  if (
    typeof path !== "string" ||
    path.length > 512 ||
    !PATH_RE.test(path) ||
    path.includes("..") ||
    path.startsWith("/") ||
    path.endsWith("/")
  ) return "path";
  return null;
}

function extension(path: string) {
  const filename = path.split("/").at(-1) ?? "";
  const dot = filename.lastIndexOf(".");
  return dot < 0 ? "" : filename.slice(dot + 1).toLowerCase();
}

function contentTypeFor(path: string) {
  switch (extension(path)) {
    case "jpg":
    case "jpeg":
      return "image/jpeg";
    case "png":
      return "image/png";
    case "webp":
      return "image/webp";
    case "gif":
      return "image/gif";
    case "heic":
      return "image/heic";
    case "heif":
      return "image/heif";
    case "pdf":
      return "application/pdf";
    default:
      return "application/octet-stream";
  }
}

async function authorizedReference(
  sb: ReturnType<typeof userClient> & {},
  bucket: string,
  path: string,
) {
  if (bucket === "finance-docs" && path.startsWith("tasks/")) {
    const { data, error } = await sb
      .from("desk_tasks")
      .select("id")
      .contains("checklist", { attachments: [{ path }] })
      .limit(1)
      .maybeSingle();
    return { found: Boolean(data), error };
  }

  if (bucket === "finance-docs") {
    const { data, error } = await sb
      .from("project_transactions")
      .select("id")
      .contains("attachment_paths", [path])
      .limit(1)
      .maybeSingle();
    return { found: Boolean(data), error };
  }

  const { data, error } = await sb
    .from("site_daily_logs")
    .select("id")
    .contains("photo_paths", [path])
    .limit(1)
    .maybeSingle();
  return { found: Boolean(data), error };
}

async function read(request: Request) {
  let body: { token?: unknown; bucket?: unknown; path?: unknown } | null;
  try {
    body = await request.json();
  } catch {
    return new Response("bad request", { status: 400 });
  }

  const sb = userClient(body?.token);
  if (!sb) return new Response("unauthorized", { status: 401 });
  const invalid = check(body?.bucket, body?.path);
  if (invalid) return new Response("bad request", { status: 400 });

  const { data: auth, error: authError } = await sb.auth.getUser();
  if (authError || !auth.user) return new Response("unauthorized", { status: 401 });

  const bucket = body!.bucket as string;
  const path = body!.path as string;
  const reference = await authorizedReference(sb, bucket, path);
  if (reference.error) {
    console.error("Unable to verify storage file access.", reference.error);
    return new Response("access check failed", { status: 503 });
  }
  if (!reference.found) return new Response("not found", { status: 404 });

  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.storage.from(bucket).download(path);
    if (error || !data) return new Response("not found", { status: 404 });

    const contentType = contentTypeFor(path);
    const inline = contentType.startsWith("image/") || contentType === "application/pdf";
    const filename = path.split("/").at(-1)?.replace(/[^A-Za-z0-9_.-]/g, "_") || "file";
    return new Response(data, {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${filename}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (cause) {
    console.error("Unable to read authorized storage file.", cause);
    return new Response("storage unavailable", { status: 503 });
  }
}

export const Route = createFileRoute("/api/public/storage")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          if ((request.headers.get("content-type") ?? "").includes("application/json")) {
            return await read(request);
          }

          const form = await request.formData();
          const sb = userClient(form.get("token"));
          if (!sb) return new Response("unauthorized", { status: 401 });

          const { data: auth, error: authError } = await sb.auth.getUser();
          if (authError || !auth.user) return new Response("unauthorized", { status: 401 });

          const bucket = form.get("bucket");
          const path = form.get("path");
          const file = form.get("file");
          if (check(bucket, path) || !(file instanceof File)) {
            return new Response("bad request", { status: 400 });
          }
          if (file.size > MAX) return new Response("too large", { status: 413 });

          const normalizedBucket = bucket as string;
          const normalizedPath = path as string;
          if (normalizedBucket === "finance-docs" && normalizedPath.startsWith("tasks/")) {
            if (
              normalizedPath.split("/").length !== 2 ||
              !TASK_ATTACHMENT_EXTENSIONS.has(extension(normalizedPath))
            ) return new Response("bad request", { status: 400 });

            const { data: canManage, error: permissionError } = await sb.rpc("workdesk_can", {
              p_action: "tasks.manage",
            });
            if (permissionError) {
              console.error("Unable to verify task attachment upload permission.", permissionError);
              return new Response("permission check failed", { status: 503 });
            }
            if (canManage !== true) return new Response("forbidden", { status: 403 });

            const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
            const { error: uploadError } = await supabaseAdmin.storage
              .from(normalizedBucket)
              .upload(normalizedPath, file, {
                contentType: contentTypeFor(normalizedPath),
                upsert: false,
              });
            if (uploadError) {
              console.error("Task attachment upload failed.", uploadError);
              return new Response("upload failed", { status: 403 });
            }
          } else {
            const { error: uploadError } = await sb.storage
              .from(normalizedBucket)
              .upload(normalizedPath, file, {
                contentType: file.type || "application/octet-stream",
                upsert: false,
              });
            if (uploadError) {
              console.error("Storage upload failed.", uploadError);
              return new Response("upload failed", { status: 403 });
            }
          }

          return Response.json({ path: normalizedPath });
        } catch (cause) {
          console.error("Storage request failed.", cause);
          return new Response("storage unavailable", { status: 503 });
        }
      },
    },
  },
});
