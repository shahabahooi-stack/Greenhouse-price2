import { useRef, useState } from "react";
import { Download, Eye, FileText, ImageIcon, Loader2, Paperclip, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/store/client";
import type { TaskAttachment } from "@/lib/workdesk";
import { cn } from "@/lib/utils";

/** فایل‌های کار در همان R2 خود سایت و در سبد اختصاصی «کارها» ذخیره می‌شوند. */
export const TASK_FILE_BUCKET = "task-files";
export const MAX_TASK_FILES = 10;
export const MAX_TASK_FILE_BYTES = 15 * 1024 * 1024;

const ALLOWED_EXTENSIONS = new Set([
  "jpg", "jpeg", "png", "webp", "gif", "heic", "heif", "bmp", "tif", "tiff",
  "pdf", "doc", "docx", "xls", "xlsx", "csv", "txt", "rtf", "ppt", "pptx",
  "zip", "rar", "7z", "dwg", "dxf", "mp4", "mp3", "wav",
]);

export function taskFileExt(name: string) {
  return (name.split(".").pop() || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function isAllowedTaskFile(file: File) {
  const extension = taskFileExt(file.name);
  if (!ALLOWED_EXTENSIONS.has(extension)) return false;
  return file.size > 0 && file.size <= MAX_TASK_FILE_BYTES;
}

export const taskFileLimitLabel = "عکس، PDF، فایل آفیس، فشرده یا نقشه — حداکثر ۱۵ مگابایت";

export function fileSizeLabel(bytes: number) {
  if (!bytes) return "۰";
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 1 }).format(mb)} مگابایت`;
  return `${new Intl.NumberFormat("fa-IR").format(Math.max(1, Math.round(bytes / 1024)))} کیلوبایت`;
}

export function taskFileUrl(path: string, download = false) {
  const params = new URLSearchParams({ bucket: TASK_FILE_BUCKET, path });
  if (download) params.set("download", "1");
  return `/api/files?${params.toString()}`;
}

const isImage = (attachment: TaskAttachment) =>
  attachment.type?.startsWith("image/") ||
  ["jpg", "jpeg", "png", "webp", "gif", "heic", "heif", "bmp", "tif", "tiff"].includes(
    taskFileExt(attachment.name || attachment.path),
  );

/** یک فایل را زیر پوشهٔ همان کار بارگذاری می‌کند تا حذف و پیگیری ساده باشد. */
export async function uploadTaskFile(taskId: string, file: File) {
  const path = `${taskId}/${crypto.randomUUID()}.${taskFileExt(file.name) || "bin"}`;
  const { error } = await supabase.storage.from(TASK_FILE_BUCKET).upload(path, file, { upsert: true });
  if (error) return { attachment: null, error: error.message };
  const attachment: TaskAttachment = {
    path,
    name: file.name,
    size: file.size,
    type: file.type || "application/octet-stream",
  };
  return { attachment, error: null };
}

export async function removeTaskFiles(paths: string[]) {
  if (!paths.length) return;
  await supabase.storage.from(TASK_FILE_BUCKET).remove(paths);
}

/** فهرست پیوست‌ها با پیش‌نمایش عکس، دانلود و حذف. */
export function TaskAttachmentList({
  attachments,
  editable,
  busy,
  onRemove,
}: {
  attachments: TaskAttachment[];
  editable: boolean;
  busy?: boolean;
  onRemove: (attachment: TaskAttachment) => void;
}) {
  if (attachments.length === 0) {
    return <p className="text-muted-foreground">پیوستی برای این کار ثبت نشده است.</p>;
  }
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {attachments.map((attachment) => (
        <li
          key={attachment.path}
          className="flex items-center gap-2 rounded-xl border border-border/60 bg-card/70 p-2"
        >
          {isImage(attachment) ? (
            <a
              href={taskFileUrl(attachment.path)}
              target="_blank"
              rel="noreferrer"
              className="size-11 shrink-0 overflow-hidden rounded-lg border border-border/60 bg-secondary/50"
              title="نمایش عکس"
            >
              <img
                src={taskFileUrl(attachment.path)}
                alt={attachment.name}
                loading="lazy"
                className="size-full object-cover"
              />
            </a>
          ) : (
            <span className="grid size-11 shrink-0 place-items-center rounded-lg border border-border/60 bg-secondary/50 text-muted-foreground">
              {taskFileExt(attachment.name) === "pdf" ? <FileText className="size-5" /> : <Paperclip className="size-5" />}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] font-semibold" title={attachment.name}>
              {attachment.name}
            </p>
            <p className="text-[10px] text-muted-foreground">{fileSizeLabel(attachment.size)}</p>
          </div>
          <div className="flex shrink-0 items-center gap-0.5">
            <a
              href={taskFileUrl(attachment.path)}
              target="_blank"
              rel="noreferrer"
              className="grid size-7 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"
              title="باز کردن"
              aria-label={`باز کردن ${attachment.name}`}
            >
              <Eye className="size-3.5" />
            </a>
            <a
              href={taskFileUrl(attachment.path, true)}
              className="grid size-7 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"
              title="دانلود"
              aria-label={`دانلود ${attachment.name}`}
            >
              <Download className="size-3.5" />
            </a>
            {editable && (
              <Button
                type="button"
                size="icon"
                variant="ghost"
                disabled={busy}
                className="size-7 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                title="حذف پیوست"
                aria-label={`حذف ${attachment.name}`}
                onClick={() => onRemove(attachment)}
              >
                <Trash2 className="size-3.5" />
              </Button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

/** کادر انتخاب فایل؛ هم در فرم کار جدید و هم در جزئیات کار استفاده می‌شود. */
export function TaskFilePicker({
  disabled,
  onPick,
  label = "افزودن عکس یا فایل",
  hint = taskFileLimitLabel,
}: {
  disabled?: boolean;
  onPick: (files: File[]) => void;
  label?: string;
  hint?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          if (files.length) onPick(files);
        }}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        className={cn(
          "flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-secondary/30 px-3 py-3 text-xs font-semibold text-muted-foreground transition hover:border-primary/50 hover:text-foreground",
          disabled && "cursor-not-allowed opacity-60",
        )}
      >
        <Paperclip className="size-4 text-[var(--lux-navy)]" aria-hidden />
        {label}
      </button>
      <p className="mt-1 text-[10px] text-muted-foreground">{hint}</p>
    </div>
  );
}

/** فهرست فایل‌های انتخاب‌شده پیش از ثبت کار. */
export function PendingFileList({
  files,
  onRemove,
}: {
  files: File[];
  onRemove: (index: number) => void;
}) {
  if (files.length === 0) return null;
  return (
    <ul className="mt-2 space-y-1">
      {files.map((file, index) => (
        <li
          key={`${file.name}-${index}`}
          className="flex items-center gap-2 rounded-lg border border-border/60 bg-card/70 px-2 py-1 text-[11px]"
        >
          {file.type.startsWith("image/") ? <ImageIcon className="size-3.5 shrink-0" /> : <Paperclip className="size-3.5 shrink-0" />}
          <span className="min-w-0 flex-1 truncate" title={file.name}>
            {file.name}
          </span>
          <span className="shrink-0 text-[10px] text-muted-foreground">{fileSizeLabel(file.size)}</span>
          <button
            type="button"
            onClick={() => onRemove(index)}
            aria-label={`حذف ${file.name} از پیوست‌ها`}
            className="grid size-5 shrink-0 place-items-center rounded text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          >
            <X className="size-3" />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** بخش پیوست در جزئیات کار: بارگذاری، حذف و ذخیرهٔ فهرست روی خود رکورد کار. */
export function TaskAttachmentsSection({
  taskId,
  attachments,
  canEdit,
  busy,
  onSave,
}: {
  taskId: string;
  attachments: TaskAttachment[];
  canEdit: boolean;
  busy: boolean;
  onSave: (next: TaskAttachment[]) => Promise<void>;
}) {
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const addFiles = async (picked: File[]) => {    setNotice(null);
    if (attachments.length + picked.length > MAX_TASK_FILES) {
      setNotice(`حداکثر ${new Intl.NumberFormat("fa-IR").format(MAX_TASK_FILES)} فایل برای هر کار مجاز است.`);
      return;
    }
    if (picked.some((file) => !isAllowedTaskFile(file))) {
      setNotice(`نوع یا حجم فایل مجاز نیست؛ ${taskFileLimitLabel}.`);
      return;
    }
    setUploading(true);
    const added: TaskAttachment[] = [];
    let failure: string | null = null;
    for (const file of picked) {
      const { attachment, error } = await uploadTaskFile(taskId, file);
      if (error || !attachment) {
        failure = error || "بارگذاری فایل انجام نشد.";
        break;
      }
      added.push(attachment);
    }
    if (failure && added.length) {
      await removeTaskFiles(added.map((attachment) => attachment.path));
      added.length = 0;
    }
    if (added.length) await persist([...attachments, ...added]);
    setNotice(failure);
    setUploading(false);
  };

  const persist = async (next: TaskAttachment[]) => {
    try {
      await onSave(next);
      return true;
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : "ذخیرهٔ پیوست‌ها روی کار انجام نشد.");
      return false;
    }
  };

  const remove = async (attachment: TaskAttachment) => {
    setUploading(true);
    await removeTaskFiles([attachment.path]);
    await persist(attachments.filter((item) => item.path !== attachment.path));
    setUploading(false);
  };

  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 font-display text-sm font-bold">
          <Paperclip className="size-4" /> پیوست‌ها
          {attachments.length > 0 && (
            <span className="text-[10px] font-normal text-muted-foreground">
              ({new Intl.NumberFormat("fa-IR").format(attachments.length)})
            </span>
          )}
        </h3>
        {(uploading || busy) && <Loader2 className="size-3.5 animate-spin text-muted-foreground" />}
      </div>
      <TaskAttachmentList attachments={attachments} editable={canEdit} busy={uploading || busy} onRemove={(attachment) => void remove(attachment)} />
      {canEdit && (
        <TaskFilePicker disabled={uploading || busy} onPick={(files) => void addFiles(files)} />
      )}
      {notice && (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/8 px-2 py-1 text-[11px] text-destructive">
          {notice}
        </p>
      )}
    </section>
  );
}
