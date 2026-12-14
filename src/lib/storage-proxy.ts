type Bucket = "finance-docs" | "site-log-photos";

function fileUrl(bucket: Bucket, path: string) {
  const params = new URLSearchParams({ bucket, path });
  return `/api/files?${params.toString()}`;
}

/** Uploads through this site's own server so phones never talk to an external storage host. */
export async function uploadViaServer(bucket: Bucket, path: string, file: File): Promise<boolean> {
  try {
    const form = new FormData();
    form.append("bucket", bucket);
    form.append("path", path);
    form.append("file", file);
    const response = await fetch("/api/files", {
      method: "POST",
      credentials: "same-origin",
      body: form,
    });
    if (!response.ok) {
      console.error("upload via server rejected", response.status, await response.text().catch(() => ""));
    }
    return response.ok;
  } catch (cause) {
    console.error("upload via server failed", cause);
    return false;
  }
}

export async function deleteFilesViaServer(bucket: Bucket, paths: string[]): Promise<boolean> {
  if (paths.length === 0) return true;
  try {
    const response = await fetch("/api/files", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ bucket, paths }),
    });
    return response.ok;
  } catch (cause) {
    console.error("delete via server failed", cause);
    return false;
  }
}

/**
 * Returns this site's same-origin file URL. The browser sends the session cookie and
 * caches the response, so images are only fetched when they actually render instead of
 * every visit downloading each photo as a blob first.
 */
export async function fileUrlViaServer(bucket: Bucket, path: string): Promise<string> {
  return fileUrl(bucket, path);
}

export function fileExt(file: File) {
  const extension = (file.name.split(".").pop() || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  return extension || (file.type === "application/pdf" ? "pdf" : "jpg");
}

export function isAllowedUpload(file: File, allowPdf: boolean) {
  const extension = fileExt(file);
  const image =
    file.type.startsWith("image/") ||
    ["jpg", "jpeg", "png", "webp", "heic", "heif"].includes(extension);
  const pdf = allowPdf && (file.type === "application/pdf" || extension === "pdf");
  return (image || pdf) && file.size <= 10 * 1024 * 1024;
}
