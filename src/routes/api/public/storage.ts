import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";

const BUCKETS = new Set(["finance-docs", "site-log-photos"]);
const PATH_RE = /^[A-Za-z0-9_-]+(\/[A-Za-z0-9_.-]+){1,3}$/;
const MAX = 10 * 1024 * 1024;

// The token travels in the body, not a header: the preview host adds large cookies and
// an extra Authorization header pushes requests over its header limit (HTTP 431).
function userClient(token: unknown) {
  if (typeof token !== "string" || !token) return null;
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient(process.env["SUPABASE_URL"]!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}`, apikey: key } },
  });
}

function check(bucket: unknown, path: unknown): string | null {
  if (typeof bucket !== "string" || !BUCKETS.has(bucket)) return "bucket";
  if (typeof path !== "string" || !PATH_RE.test(path) || path.includes("..")) return "path";
  return null;
}

async function read(request: Request) {
  const body = (await request.json().catch(() => null)) as { token?: unknown; bucket?: unknown; path?: unknown } | null;
  const sb = userClient(body?.token);
  if (!sb) return new Response("unauthorized", { status: 401 });
  if (check(body?.bucket, body?.path)) return new Response("bad request", { status: 400 });
  const { data, error } = await sb.storage.from(body!.bucket as string).download(body!.path as string);
  if (error || !data) return new Response("not found", { status: 404 });
  return new Response(data, { headers: { "Content-Type": data.type || "application/octet-stream", "Cache-Control": "private, no-store" } });
}

export const Route = createFileRoute("/api/public/storage")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if ((request.headers.get("content-type") ?? "").includes("application/json")) return read(request);
        const form = await request.formData();
        const sb = userClient(form.get("token"));
        if (!sb) return new Response("unauthorized", { status: 401 });
        const { data: u } = await sb.auth.getUser();
        if (!u.user) return new Response("unauthorized", { status: 401 });
        const bucket = form.get("bucket"), path = form.get("path"), file = form.get("file");
        if (check(bucket, path) || !(file instanceof File)) return new Response("bad request", { status: 400 });
        if (file.size > MAX) return new Response("too large", { status: 413 });
        const { error } = await sb.storage.from(bucket as string).upload(path as string, file, {
          contentType: file.type || "application/octet-stream", upsert: false,
        });
        if (error) { console.error("storage upload failed", error); return new Response("upload failed", { status: 403 }); }
        return Response.json({ path });
      },
    },
  },
});
