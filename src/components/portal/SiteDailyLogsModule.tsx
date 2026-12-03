import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Camera, ImagePlus, Pencil, Save, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FaDateInput } from "@/components/ui/fa-date-input";
import { supabase } from "@/integrations/supabase/client";
import { uploadViaServer, fileUrlViaServer, fileExt, isAllowedUpload } from "@/lib/storage-proxy";
import { canManageRecord } from "@/integrations/supabase/roles";
import type { Database } from "@/integrations/supabase/types";
import { formatPersianDate, todayIsoDate } from "@/lib/erp-operations";
import type { AppRole } from "@/integrations/supabase/roles";
import { usePortalAuth } from "./auth-context";

type Project = Database["public"]["Tables"]["projects"]["Row"];
type SiteLog = Database["public"]["Tables"]["site_daily_logs"]["Row"];
type Stage = SiteLog["stage"];

const stages: { id: Stage; label: string }[] = [
  { id: "foundation", label: "فونداسیون" },
  { id: "columns", label: "ستون‌گذاری" },
  { id: "arches", label: "نصب کمان" },
  { id: "covering", label: "نایلون‌کشی و پوشش" },
  { id: "utilities", label: "تأسیسات" },
  { id: "other", label: "سایر فعالیت‌ها" },
];

function fa(value: number) {
  return new Intl.NumberFormat("fa-IR").format(value);
}

function Notice({ children, error = false }: { children: string; error?: boolean }) {
  return (
    <p
      role={error ? "alert" : "status"}
      className={`rounded-lg border p-3 text-sm leading-6 ${
        error
          ? "border-destructive/30 bg-destructive/5 text-destructive"
          : "border-border bg-secondary/50 text-muted-foreground"
      }`}
    >
      {children}
    </p>
  );
}

export function SiteDailyLogsModule({ role }: { role: AppRole }) {
  const auth = usePortalAuth();
  const canWrite = role === "admin" || role === "engineering" || role === "factory";
  const [projects, setProjects] = useState<Project[]>([]);
  const [logs, setLogs] = useState<SiteLog[]>([]);
  const [signedPhotos, setSignedPhotos] = useState<Record<string, string>>({});
  const [projectId, setProjectId] = useState("");
  const [workDate, setWorkDate] = useState(todayIsoDate);
  const [stage, setStage] = useState<Stage>("foundation");
  const [description, setDescription] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [editingLog, setEditingLog] = useState<SiteLog | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const [projectResult, logResult] = await Promise.all([
      supabase.from("projects").select("*").order("updated_at", { ascending: false }),
      supabase
        .from("site_daily_logs")
        .select("*")
        .order("work_date", { ascending: false })
        .limit(200),
    ]);
    if (projectResult.error || logResult.error) {
      console.error("Unable to load site daily logs.", projectResult.error ?? logResult.error);
      setError("گزارش‌ها یا پروژه‌ها بارگیری نشدند؛ migration و دسترسی نقش را بررسی کنید.");
      setLoading(false);
      return;
    }
    const nextProjects = projectResult.data ?? [];
    const nextLogs = logResult.data ?? [];
    setProjects(nextProjects);
    setLogs(nextLogs);
    setProjectId((current) => current || nextProjects[0]?.id || "");

    const photoPaths = nextLogs.flatMap((log) => log.photo_paths);
    const signed = await Promise.all(
      photoPaths.map(async (path) => {
        return [path, await fileUrlViaServer("site-log-photos", path)] as const;
      }),
    );
    setSignedPhotos(Object.fromEntries(signed));
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canWrite) return;
    setError("");
    setMessage("");
    const isoDate = workDate;
    if (!projectId || !isoDate || !description.trim()) {
      setError("پروژه، تاریخ و شرح گزارش را انتخاب یا وارد کنید.");
      return;
    }
    if (files.length > 5) {
      setError("حداکثر ۵ تصویر برای هر گزارش مجاز است.");
      return;
    }
    const invalidFile = files.find(
(file) => !isAllowedUpload(file, false));
    if (invalidFile) {
      setError("فقط عکس با حداکثر ۱۰ مگابایت مجاز است.");
      return;
    }

    setBusy(true);
    const logId = globalThis.crypto.randomUUID();
    const paths = files.map((file, index) => {
      const extension = fileExt(file);
      return `${projectId}/${logId}/${index + 1}-${globalThis.crypto.randomUUID()}.${extension}`;
    });
    const { error: insertError } = await supabase.from("site_daily_logs").insert({
      id: logId,
      project_id: projectId,
      work_date: isoDate,
      stage,
      description: description.trim(),
      photo_paths: paths,
    });
    if (insertError) {
      console.error("Unable to create a site daily log.", insertError);
      setError("ثبت گزارش انجام نشد؛ دسترسی نقش یا migration را بررسی کنید.");
      setBusy(false);
      return;
    }

    const uploaded: string[] = [];
    for (const [index, file] of files.entries()) {
      const path = paths[index];
      if (!path) continue;
      const ok = await uploadViaServer("site-log-photos", path, file);
      if (!ok) {
        if (uploaded.length) {
          const { error: cleanupError } = await supabase.storage
            .from("site-log-photos")
            .remove(uploaded);
          if (cleanupError)
            console.error("Unable to clean up partial site-log photo uploads.", cleanupError);
        }
        const { error: updateError } = await supabase
          .from("site_daily_logs")
          .update({ photo_paths: [] })
          .eq("id", logId);
        if (updateError) console.error("Unable to clear failed site-log photo paths.", updateError);
        setError(
          "بارگذاری تصویر انجام نشد؛ گزارش بدون تصویر باقی ماند. اتصال و مجوز Storage را بررسی کنید.",
        );
        await load();
        setBusy(false);
        return;
      }
      uploaded.push(path);
    }

    setDescription("");
    setFiles([]);
    setWorkDate(todayIsoDate());
    setMessage("گزارش روزانه و تصاویر پروژه ثبت شدند.");
    await load();
    setBusy(false);
  }

  function canEditLog(_log?: SiteLog) {
    return Boolean(
      auth && canManageRecord(role, "site-logs", auth.permissions, auth.recordPermissions, "edit"),
    );
  }

  function canDeleteLog() {
    return Boolean(
      auth && canManageRecord(role, "site-logs", auth.permissions, auth.recordPermissions, "delete"),
    );
  }

  async function saveLogEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const draft = editingLog;
    if (!draft || !canEditLog(draft)) return;
    if (!draft.project_id || !draft.work_date || !draft.description.trim()) {
      setError("پروژه، تاریخ و شرح گزارش را کامل کنید.");
      return;
    }

    setBusy(true);
    setError("");
    setMessage("");
    try {
      const { data: updated, error: updateError } = await supabase
        .from("site_daily_logs")
        .update({
          project_id: draft.project_id,
          work_date: draft.work_date,
          stage: draft.stage,
          description: draft.description.trim(),
        })
        .eq("id", draft.id)
        .select("id")
        .maybeSingle();

      if (updateError || !updated) {
        console.error("Unable to update a site daily log.", updateError);
        setError("ویرایش گزارش انجام نشد؛ فقط نویسندهٔ گزارش یا مدیر می‌تواند آن را ویرایش کند.");
        return;
      }

      setEditingLog(null);
      setMessage("گزارش روزانه ویرایش شد.");
      await load();
    } catch (cause) {
      console.error("Unable to update a site daily log.", cause);
      setError("ویرایش گزارش روزانه انجام نشد؛ اتصال را بررسی کنید.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteLog(log: SiteLog) {
    if (!canDeleteLog()) return;
    if (!window.confirm("آیا از حذف این گزارش روزانه و تصاویر آن مطمئن هستید؟")) return;

    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (log.photo_paths.length > 0) {
        const { error: photoDeleteError } = await supabase.storage
          .from("site-log-photos")
          .remove(log.photo_paths);
        if (photoDeleteError) {
          console.error("Unable to delete site daily log photos.", photoDeleteError);
          setError("حذف تصاویر گزارش انجام نشد؛ خود گزارش حذف نشد.");
          return;
        }
      }

      const { error: deleteError } = await supabase
        .from("site_daily_logs")
        .delete()
        .eq("id", log.id);
      if (deleteError) {
        console.error("Unable to delete a site daily log.", deleteError);
        setError("حذف گزارش انجام نشد؛ ممکن است تصاویر حذف شده باشند.");
        return;
      }

      if (editingLog?.id === log.id) setEditingLog(null);
      setMessage("گزارش روزانه حذف شد.");
      await load();
    } catch (cause) {
      console.error("Unable to delete a site daily log.", cause);
      setError("حذف گزارش روزانه انجام نشد؛ اتصال را بررسی کنید.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <header className="mb-6 space-y-1">
        <p className="text-xs font-semibold text-primary">اجرای پروژه</p>
        <h1 className="font-display text-2xl font-extrabold">گزارش روزانهٔ کارگاه</h1>
        <p className="text-sm text-muted-foreground">
          تایم‌لاین پروژه و تصاویر اجرا برای کاربران مجاز شرکت؛ تاریخ‌ها بر اساس تقویم شمسی.
        </p>
      </header>
      {error && <Notice error>{error}</Notice>}
      {message && <Notice>{message}</Notice>}
      {canWrite && (
        <form onSubmit={submit} className="mb-6 space-y-4 rounded-xl border bg-card p-4 sm:p-5">
          <h2 className="flex items-center gap-2 font-display font-bold">
            <Camera className="size-5 text-primary" />
            ثبت گزارش جدید
          </h2>
          {projects.length === 0 ? (
            <Notice error>برای ثبت گزارش ابتدا یک پروژه ایجاد کنید.</Notice>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="space-y-1.5 text-sm font-medium">
                  پروژه
                  <select
                    value={projectId}
                    onChange={(event) => setProjectId(event.target.value)}
                    className="h-10 w-full rounded-md border border-input bg-background px-3"
                  >
                    {projects.map((project) => (
                      <option key={project.id} value={project.id}>
                        {project.name} · {project.customer_name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1.5 text-sm font-medium">
                  مرحلهٔ اجرا
                  <select
                    value={stage}
                    onChange={(event) => setStage(event.target.value as Stage)}
                    className="h-10 w-full rounded-md border border-input bg-background px-3"
                  >
                    {stages.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1.5 text-sm font-medium">
                  تاریخ شمسی
                  <FaDateInput
                    value={workDate}
                    onChange={setWorkDate}
                    ariaLabel="تاریخ روز کاری"
                  />
                </label>
              </div>
              <label className="block space-y-1.5 text-sm font-medium">
                شرح کار روزانه
                <textarea
                  required
                  maxLength={5000}
                  rows={4}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  className="w-full rounded-md border border-input bg-background p-3"
                />
              </label>
              <label className="block space-y-1.5 text-sm font-medium">
                تصاویر (حداکثر ۵ فایل، هرکدام تا ۱۰ مگابایت)
                <span className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-dashed border-input px-3 text-sm text-muted-foreground">
                  <ImagePlus className="size-4" />
                  انتخاب تصاویر پروژه
                  <input
                    className="sr-only"
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(event) => setFiles(Array.from(event.target.files ?? []).slice(0, 6))}
                  />
                </span>
                {files.length > 0 && (
                  <span className="block text-xs text-muted-foreground">
                    {fa(files.length)} فایل انتخاب شد: {files.map((file) => file.name).join("، ")}
                  </span>
                )}
              </label>
              <Button type="submit" disabled={busy || projects.length === 0}>
                {busy ? "در حال ثبت و بارگذاری…" : "ثبت گزارش روزانه"}
              </Button>
            </>
          )}
        </form>
      )}
      {!canWrite && (
        <Notice>
          این نقش امکان ثبت گزارش ندارد؛ مدیر، فنی یا سرپرست کارخانه می‌تواند گزارش ثبت کند.
        </Notice>
      )}
      <section className="mt-6 space-y-4">
        <h2 className="font-display text-lg font-bold">تایم‌لاین تصویری پروژه</h2>
        {loading ? (
          <p className="py-8 text-center text-sm text-muted-foreground">در حال بارگیری گزارش‌ها…</p>
        ) : logs.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            هنوز گزارشی ثبت نشده است.
          </p>
        ) : (
          logs.map((log) => {
            const project = projects.find((item) => item.id === log.project_id);
            return (
              <article key={log.id} className="rounded-xl border bg-card p-4 sm:p-5">
                <header className="flex flex-wrap items-start justify-between gap-2 border-b pb-3">
                  <div>
                    <h3 className="font-bold">{project?.name ?? "پروژه"}</h3>
                    <p className="text-sm text-muted-foreground">
                      {project?.customer_name ?? ""}
                      {" · "}
                      {stages.find((item) => item.id === log.stage)?.label ?? log.stage}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <time className="text-sm text-muted-foreground" dateTime={log.work_date}>
                      {formatPersianDate(log.work_date)}
                    </time>
                    {canEditLog(log) && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busy || (editingLog !== null && editingLog.id !== log.id)}
                        onClick={() =>
                          setEditingLog((current) => (current?.id === log.id ? null : log))
                        }
                      >
                        <Pencil className="size-4" />
                        {editingLog?.id === log.id ? "بستن ویرایش" : "ویرایش"}
                      </Button>
                    )}
                    {canDeleteLog() && (
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        disabled={busy || (editingLog !== null && editingLog.id !== log.id)}
                        onClick={() => void deleteLog(log)}
                      >
                        <Trash2 className="size-4" />
                        حذف
                      </Button>
                    )}
                  </div>
                </header>
                {editingLog?.id === log.id ? (
                  <form onSubmit={(event) => void saveLogEdit(event)} className="space-y-3 py-4">
                    <div className="grid gap-3 sm:grid-cols-3">
                      <label className="space-y-1.5 text-sm font-medium">
                        پروژه
                        <select
                          value={editingLog.project_id}
                          onChange={(event) =>
                            setEditingLog((current) =>
                              current ? { ...current, project_id: event.target.value } : current,
                            )
                          }
                          className="h-10 w-full rounded-md border border-input bg-background px-3"
                        >
                          {projects.map((project) => (
                            <option key={project.id} value={project.id}>
                              {project.name} · {project.customer_name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-1.5 text-sm font-medium">
                        مرحلهٔ اجرا
                        <select
                          value={editingLog.stage}
                          onChange={(event) =>
                            setEditingLog((current) =>
                              current
                                ? { ...current, stage: event.target.value as Stage }
                                : current,
                            )
                          }
                          className="h-10 w-full rounded-md border border-input bg-background px-3"
                        >
                          {stages.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-1.5 text-sm font-medium">
                        تاریخ شمسی
                        <FaDateInput
                          value={editingLog.work_date}
                          onChange={(work_date) =>
                            setEditingLog((current) =>
                              current ? { ...current, work_date } : current,
                            )
                          }
                          ariaLabel="تاریخ گزارش روزانه"
                        />
                      </label>
                    </div>
                    <label className="block space-y-1.5 text-sm font-medium">
                      شرح کار روزانه
                      <textarea
                        required
                        maxLength={5000}
                        rows={4}
                        value={editingLog.description}
                        onChange={(event) =>
                          setEditingLog((current) =>
                            current ? { ...current, description: event.target.value } : current,
                          )
                        }
                        className="w-full rounded-md border border-input bg-background p-3"
                      />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <Button type="submit" disabled={busy}>
                        <Save className="size-4" />
                        {busy ? "در حال ذخیره…" : "ذخیرهٔ تغییرات"}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={busy}
                        onClick={() => setEditingLog(null)}
                      >
                        <X className="size-4" />
                        انصراف
                      </Button>
                    </div>
                  </form>
                ) : (
                  <p className="whitespace-pre-wrap py-4 text-sm leading-7">{log.description}</p>
                )}
                {log.photo_paths.length > 0 && (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                    {log.photo_paths.map((path) =>
                      signedPhotos[path] ? (
                        <a
                          key={path}
                          href={signedPhotos[path]}
                          target="_blank"
                          rel="noreferrer"
                          className="overflow-hidden rounded-lg border"
                        >
                          <img
                            src={signedPhotos[path]}
                            alt={`تصویر پیشرفت ${project?.name ?? "پروژه"}`}
                            loading="lazy"
                            className="aspect-video w-full object-cover"
                          />
                        </a>
                      ) : (
                        <p
                          key={path}
                          className="rounded-lg border p-3 text-xs text-muted-foreground"
                        >
                          تصویر قابل بارگیری نیست.
                        </p>
                      ),
                    )}
                  </div>
                )}
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
