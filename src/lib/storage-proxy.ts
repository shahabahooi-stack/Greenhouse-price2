import { supabase } from "@/integrations/supabase/client";

type Bucket = "finance-docs" | "site-log-photos";

async function bearer() {
  const { data } = await supabase.auth.getSession();
  const t = data.session?.access_token;
  if (!t) throw new Error("no session");
  return { Authorization: `Bearer ${t}` };
}

/** Uploads through this site's own server so phones never talk to the storage host directly. */
export async function uploadViaServer(bucket: Bucket, path: string, file: File): Promise<boolean> {
  try {
    const fd = new FormData();
    fd.append("bucket", bucket); fd.append("path", path); fd.append("file", file);
    const res = await fetch("/api/public/storage", { method: "POST", headers: await bearer(), body: fd });
    return res.ok;
  } catch (e) { console.error("upload via server failed", e); return false; }
}

/** Downloads through this site's server and returns a local blob URL (or "" on failure). */
export async function fileUrlViaServer(bucket: Bucket, path: string): Promise<string> {
  try {
    const q = new URLSearchParams({ bucket, path });
    const res = await fetch(`/api/public/storage?${q}`, { headers: await bearer() });
    if (!res.ok) return "";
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
