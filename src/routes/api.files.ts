import { createFileRoute } from "@tanstack/react-router";

const BUCKETS = new Set(["finance-docs", "site-log-photos", "profile-photos", "staff-chat", "task-files"]);
const PATH_RE = /^[A-Za-z0-9_][A-Za-z0-9_.%\/-]{0,300}$/;
const MAX = 15 * 1024 * 1024;

function safeKey(bucket: string, path: string): string | null {
  if (!BUCKETS.has(bucket)) return null;
  if (!PATH_RE.test(path) || path.includes("..")) return null;
  return `${bucket}/${path}`;
}

async function authorize(request: Request) {
  const { bindings, ensureSchema, currentUser } = await import("@/integrations/store/server");
  const { DB } = await bindings();
  await ensureSchema(DB);
  const user = await currentUser(request, DB);
  if (!user || user.status === "suspended") return null;
  return user;
}

export const Route = createFileRoute("/api/files")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { bindings } = await import("@/integrations/store/server");
        const user = await authorize(request);
        if (!user) return new Response("unauthorized", { status: 401 });
        const url = new URL(request.url);
        const bucket = url.searchParams.get("bucket") ?? "";
        const path = url.searchParams.get("path") ?? "";
        const key = safeKey(bucket, path);
        if (!key) return new Response("bad request", { status: 400 });
        if (bucket === "staff-chat" && user.role !== "admin") {
          const conversation = path.split("/")[0] ?? "";
          if (conversation !== "general" && !conversation.includes(user.id)) {
            return new Response("forbidden", { status: 403 });
          }
        }
        const { FILES } = await bindings();
        const object = await FILES.get(key);
        if (!object) return new Response("not found", { status: 404 });
        const download = url.searchParams.get("download");
        const headers = new Headers({
          "Content-Type": object.httpMetadata?.contentType ?? "application/octet-stream",
          "Cache-Control": "private, max-age=300",
        });
        if (download) {
          const name = download === "1" ? (object.customMetadata?.["name"] ?? path.split("/").pop() ?? "file") : download;
          /* نام‌های فارسی باید به شکل UTF-8 در هدر بنشینند، وگرنه نام فایل دانلودشده نامفهوم می‌شود. */
          const ascii = name.replace(/[^\x20-\x7E]/g, "_").replace(/["\\]/g, "");
          const encoded = encodeURIComponent(name).replace(
            /[!'()*]/g,
            (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
          );
          headers.set("Content-Disposition", `attachment; filename="${ascii}"; filename*=UTF-8''${encoded}`);
        }
        return new Response(object.body, { headers });
      },
      POST: async ({ request }) => {
        const { bindings } = await import("@/integrations/store/server");
        const user = await authorize(request);
        if (!user) return new Response("unauthorized", { status: 401 });
        const contentType = request.headers.get("content-type") ?? "";
        if (contentType.includes("application/json")) {
          const body = (await request.json().catch(() => null)) as { bucket?: unknown; paths?: unknown } | null;
          const bucket = typeof body?.bucket === "string" ? body.bucket : "";
          const paths = Array.isArray(body?.paths) ? body.paths : [];
          const { FILES } = await bindings();
          for (const item of paths) {
            if (typeof item !== "string") continue;
            const key = safeKey(bucket, item);
            if (key) await FILES.delete(key);
          }
          return Response.json({ success: true });
        }

        const form = await request.formData();
        const bucket = String(form.get("bucket") ?? "");
        const path = String(form.get("path") ?? "");
        const file = form.get("file");
        const key = safeKey(bucket, path);
        if (!key || !(file instanceof File)) return new Response("bad request", { status: 400 });
        if (file.size > MAX) return new Response("too large", { status: 413 });
        if (bucket === "staff-chat") {
          const conversation = path.split("/")[0] ?? "";
          if (user.role !== "admin" && conversation !== "general" && !conversation.includes(user.id)) {
            return new Response("forbidden", { status: 403 });
          }
        }
        const { FILES } = await bindings();
        await FILES.put(key, await file.arrayBuffer(), {
          httpMetadata: { contentType: file.type || "application/octet-stream" },
          customMetadata: { name: file.name },
        });
        return Response.json({ path });
      },
    },
  },
});
