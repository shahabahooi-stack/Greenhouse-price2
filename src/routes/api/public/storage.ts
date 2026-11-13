import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";

const BUCKETS = new Set(["finance-docs", "site-log-photos"]);
const PATH_RE = /^[A-Za-z0-9_-]+(\/[A-Za-z0-9_.-]+){1,3}$/;
const MAX = 10 * 1024 * 1024;

function userClient(request: Request) {
  const auth = request.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return null;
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

export const Route = createFileRoute("/api/public/storage")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const sb = userClient(request);
        if (!sb) return new Response("unauthorized", { status: 401 });
        const { data: u } = await sb.auth.getUser();
        if (!u.user) return new Response("unauthorized", { status: 401 });
        const form = await request.formData();
        const bucket = form.get("bucket"), path = form.get("path"), file = form.get("file");
        if (check(bucket, path) || !(file instanceof File)) return new Response("bad request", { status: 400 });
        if (file.size > MAX) return new Response("too large", { status: 413 });
        const { error } = await sb.storage.from(bucket as string).upload(path as string, file, {
          contentType: file.type || "application/octet-stream", upsert: false,
        });
        if (error) { console.error("storage upload failed", error); return new Response("upload failed", { status: 403 }); }
        return Response.json({ path });
      },
      GET: async ({ request }) => {
        const sb = userClient(request);
        if (!sb) return new Response("unauthorized", { status: 401 });
        const url = new URL(request.url);
        const bucket = url.searchParams.get("bucket"), path = url.searchParams.get("path");
        if (check(bucket, path)) return new Response("bad request", { status: 400 });
        const { data, error } = await sb.storage.from(bucket!).download(path!);
        if (error || !data) return new Response("not found", { status: 404 });
        return new Response(data, { headers: { "Content-Type": data.type || "application/octet-stream", "Cache-Control": "private, no-store" } });
      },
    },
  },
});
