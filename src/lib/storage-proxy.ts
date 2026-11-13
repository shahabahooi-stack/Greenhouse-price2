import { supabase } from "@/integrations/supabase/client";

type Bucket = "finance-docs" | "site-log-photos";

// Token is sent in the body (not a header) to stay under the preview host's header size limit.
async function token() {
  const { data } = await supabase.auth.getSession();
  const t = data.session?.access_token;
  if (!t) throw new Error("no session");
  return t;
}

/** Uploads through this site's own server so phones never talk to the storage host directly. */
export async function uploadViaServer(bucket: Bucket, path: string, file: File): Promise<boolean> {
  try {
    const fd = new FormData();
    fd.append("token", await token()); fd.append("bucket", bucket); fd.append("path", path); fd.append("file", file);
    const res = await fetch("/api/public/storage", { method: "POST", body: fd });
    if (!res.ok) console.error("upload via server rejected", res.status, await res.text().catch(() => ""));
    return res.ok;
  } catch (e) { console.error("upload via server failed", e); return false; }
}

/** Downloads through this site's server and returns a local blob URL (or "" on failure). */
export async function fileUrlViaServer(bucket: Bucket, path: string): Promise<string> {
  try {
    const res = await fetch("/api/public/storage", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: await token(), bucket, path }),
    });
    if (!res.ok) { console.error("file read via server rejected", res.status); return ""; }
    return URL.createObjectURL(await res.blob());
  } catch { return ""; }
}

export function fileExt(f: File) {
  const e = (f.name.split(".").pop() || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  return e || (f.type === "application/pdf" ? "pdf" : "jpg");
}

export function isAllowedUpload(f: File, allowPdf: boolean) {
  const ext = fileExt(f);
  const img = f.type.startsWith("image/") || ["jpg", "jpeg", "png", "webp", "heic", "heif"].includes(ext);
  const pdf = allowPdf && (f.type === "application/pdf" || ext === "pdf");
  return (img || pdf) && f.size <= 10 * 1024 * 1024;
}
