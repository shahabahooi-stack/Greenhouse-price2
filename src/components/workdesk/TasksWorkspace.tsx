import { useMemo, useRef, useState, type ChangeEvent } from "react";
import {
  CheckCircle2,
  Download,
  FileText,
  Image,
  LayoutList,
  Paperclip,
  Pencil,
  Plus,
  Printer,
  Save,
  Siren,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { FaDateInput } from "@/components/ui/fa-date-input";
import type { PortalAuth } from "@/components/portal/auth-context";
import { canManageRecord } from "@/integrations/supabase/roles";
import {
  canDo,
  faDate,
  faNumber,
  isPast,
  openReferralStatuses,
  referralActionLabels,
  referralActions,
  resultKindLabels,
  taskPriorityLabels,
  taskStatusLabels,
  taskStatuses,
  type ReferralAction,
  type ResultKind,
  type TaskRow,
  type TaskStatus,
} from "@/lib/workdesk";
import {
  addComment,
  createReferrals,
  createResult,
  createTask,
  deleteRecord,
  friendlyError,
  technicalError,
  toApiError,
  updateTask,
  type ApiError,
  type TaskAttachment,
} from "./api";
import type { WorkdeskBundle } from "./WorkDeskCenter";
import {
  Chip,
  DeleteButton,
  Empty,
  ErrorNotice,
  Field,
  Modal,
  Panel,
  PersonSelect,
  SelectInput,
  TextArea,
  TextInput,
  TODAY,
} from "./ui";
import { cn } from "@/lib/utils";
import { fileUrlViaServer, uploadViaServer } from "@/lib/storage-proxy";

type Props = {
  auth: PortalAuth;
  data: WorkdeskBundle;
  nameOf: (id: string | null | undefined) => string;
  refresh: () => Promise<void>;
  setError: (error: ApiError) => void;
};

const statusOptions = taskStatuses.map((status) => ({ value: status, label: taskStatusLabels[status] }));
const priorityOptions = Object.entries(taskPriorityLabels).map(([value, label]) => ({ value, label }));
const actionOptions = referralActions.map((action) => ({ value: action, label: referralActionLabels[action] }));
const resultOptions = [
  { value: "done", label: "انجام شد" },
  { value: "need_info", label: "نیاز به اطلاعات بیشتر" },
  { value: "rejected", label: "رد شد" },
  { value: "new_task", label: "منجر به کار جدید" },
];

const MAX_TASK_ATTACHMENT_SIZE = 10 * 1024 * 1024;
const TASK_ATTACHMENT_EXTENSIONS = new Set([
  "jpg",
  "jpeg",
  "png",
  "webp",
  "gif",
  "heic",
  "heif",
  "pdf",
  "doc",
  "docx",
  "xls",
  "xlsx",
  "ppt",
  "pptx",
  "txt",
  "csv",
  "odt",
  "ods",
  "odp",
  "rtf",
]);
const TASK_ATTACHMENT_ACCEPT =
  "image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,application/pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.odt,.ods,.odp,.rtf";

function isAllowedTaskFile(file: File) {
  const extension = file.name.split(".").pop()?.toLowerCase();
  return (
    file.size <= MAX_TASK_ATTACHMENT_SIZE &&
    Boolean(extension && TASK_ATTACHMENT_EXTENSIONS.has(extension))
  );
}

function safeTaskFileName(name: string) {
  return (
    name
      .trim()
      .normalize("NFKD")
      .replace(/[^A-Za-z0-9_.-]/g, "_")
      .replace(/\.{2,}/g, ".")
      .replace(/^\.+/, "")
      .slice(0, 120) || "attachment"
  );
}

function taskFileSize(size: number) {
  const formatter = new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 1 });
  if (size < 1024) return `${formatter.format(size)} بایت`;
  if (size < 1024 * 1024) return `${formatter.format(size / 1024)} کیلوبایت`;
  return `${formatter.format(size / (1024 * 1024))} مگابایت`;
}

function isTaskAttachment(value: unknown): value is TaskAttachment {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const attachment = value as Record<string, unknown>;
  return (
    typeof attachment["id"] === "string" &&
    attachment["id"].length > 0 &&
    typeof attachment["name"] === "string" &&
    typeof attachment["path"] === "string" &&
    /^tasks\/[A-Za-z0-9_.-]+$/.test(attachment["path"]) &&
    !attachment["path"].includes("..") &&
    typeof attachment["size"] === "number" &&
    Number.isFinite(attachment["size"]) &&
    attachment["size"] >= 0 &&
    typeof attachment["type"] === "string" &&
    typeof attachment["uploaded_at"] === "string"
  );
}

function taskAttachments(task: TaskRow): TaskAttachment[] {
  if (!task.checklist || typeof task.checklist !== "object" || Array.isArray(task.checklist)) {
    return [];
  }
  const attachments = (task.checklist as { attachments?: unknown }).attachments;
  return Array.isArray(attachments) ? attachments.filter(isTaskAttachment) : [];
}

function taskAttachmentIcon(attachment: TaskAttachment) {
  return attachment.type.startsWith("image/") ||
    /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(attachment.name)
    ? Image
    : FileText;
}

export function TasksWorkspace({ auth, data, nameOf, refresh, setError }: Props) {
  const [view, setView] = useState<"table" | "board">("table");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [mineOnly, setMineOnly] = useState(true);
  const [openId, setOpenId] = useState<string | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);

  const tasks = useMemo(() => {
    const needle = query.trim();
    return data.tasks.filter((task) => {
      if (mineOnly && task.assignee_id !== auth.userId && task.created_by !== auth.userId) return false;
      if (statusFilter && task.status !== statusFilter) return false;
      if (!needle) return true;
      return `${task.title} ${task.description}`.includes(needle);
    });
  }, [auth.userId, data.tasks, mineOnly, query, statusFilter]);

  const selected = data.tasks.find((task) => task.id === openId) ?? null;
  const canManage = canDo(data.permissions, auth.role, "tasks.manage");
  const canEditRecords = canManageRecord(
    auth.role,
    "workdesk",
    auth.permissions,
    auth.recordPermissions,
    "edit",
  );
  const canDeleteRecords = canManageRecord(
    auth.role,
    "workdesk",
    auth.permissions,
    auth.recordPermissions,
    "delete",
  );

  return (
    <div className="space-y-4">
      <Panel
        title="کارها"
        subtitle={`${faNumber(tasks.length)} کار در نمای جاری`}
        actions={
          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              variant={view === "table" ? "default" : "outline"}
              className="rounded-xl"
              onClick={() => setView("table")}
              aria-pressed={view === "table"}
            >
              <LayoutList className="size-4" />
            </Button>
            <Button
              size="sm"
              variant={view === "board" ? "default" : "outline"}
              className="rounded-xl"
              onClick={() => setView("board")}
              aria-pressed={view === "board"}
            >
              کانبان
            </Button>
            <Button size="sm" className="gap-1.5 rounded-xl" disabled={!canManage} onClick={() => setComposerOpen(true)}>
              <Plus className="size-4" />
              کار جدید
            </Button>
          </div>
        }
      >
        <div className="mb-3 grid gap-2 sm:grid-cols-3">
          <TextInput placeholder="جستجوی کار…" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="جستجوی کار" />
          <SelectInput
            value={statusFilter}
            onChange={setStatusFilter}
            options={[{ value: "", label: "همهٔ وضعیت‌ها" }, ...statusOptions]}
          />
          <Button
            variant={mineOnly ? "default" : "outline"}
            className="rounded-xl"
            onClick={() => setMineOnly((value) => !value)}
            aria-pressed={mineOnly}
          >
            فقط کارهای من
          </Button>
        </div>

        {tasks.length === 0 ? (
          <Empty>کاری با این فیلتر پیدا نشد.</Empty>
        ) : view === "table" ? (
          <div className="max-h-[62vh] overflow-auto rounded-xl border border-border/60">
            <table className="w-full min-w-full text-right text-xs md:min-w-[680px]">
              <thead className="sticky top-0 bg-secondary/80 backdrop-blur">
                <tr className="text-muted-foreground">
                  <th className="px-3 py-2 font-semibold">عنوان</th>
                  <th className="hidden px-3 py-2 font-semibold md:table-cell">مسئول</th>
                  <th className="px-3 py-2 font-semibold">اولویت</th>
                  <th className="px-3 py-2 font-semibold">وضعیت</th>
                  <th className="hidden px-3 py-2 font-semibold md:table-cell">پیشرفت</th>
                  <th className="px-3 py-2 font-semibold">مهلت</th>
                  <th className="w-9 px-1 py-2 font-semibold">
                    <span className="sr-only">حذف</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {tasks.map((task) => {
                  const late = task.status !== "done" && isPast(task.due_date);
                  return (
                    <tr key={task.id} className="cursor-pointer hover:bg-secondary/40" onClick={() => setOpenId(task.id)}>
                      <td className="px-3 py-2">
                        <p className="line-clamp-1 font-semibold">{task.title}</p>
                        {task.source_kind !== "manual" && <p className="text-[10px] text-muted-foreground">منبع: {task.source_kind}</p>}
                      </td>
                      <td className="hidden whitespace-nowrap px-3 py-2 md:table-cell">{nameOf(task.assignee_id)}</td>
                      <td className="whitespace-nowrap px-3 py-2">{taskPriorityLabels[task.priority] ?? task.priority}</td>
                      <td className="whitespace-nowrap px-3 py-2">
                        <Chip className={task.status === "done" ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : undefined}>
                          {taskStatusLabels[task.status]}
                        </Chip>
                      </td>
                      <td className="hidden whitespace-nowrap px-3 py-2 tabular-nums md:table-cell">{faNumber(task.progress)}٪</td>
                      <td className={cn("whitespace-nowrap px-3 py-2", late && "font-bold text-destructive")}>{faDate(task.due_date)}</td>
                      <td className="px-1 py-2" onClick={(event) => event.stopPropagation()}>
                        {canDeleteRecords && (
                          <DeleteButton
                            label="حذف کار"
                            onConfirm={async () => {
                              try {
                                await deleteRecord("desk_tasks", task.id);
                                if (openId === task.id) setOpenId(null);
                                await refresh();
                              } catch (cause) {
                                setError(toApiError(cause, "حذف کار انجام نشد."));
                              }
                            }}
                          />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid gap-2 md:grid-cols-3 xl:grid-cols-5">
            {taskStatuses.map((status) => (
              <section key={status} className="rounded-xl border border-border/60 bg-secondary/30 p-2">
                <h3 className="mb-2 flex items-center justify-between px-1 text-[11px] font-bold">
                  {taskStatusLabels[status]}
                  <span className="text-muted-foreground">{faNumber(tasks.filter((task) => task.status === status).length)}</span>
                </h3>
                <ul className="space-y-1.5">
                  {tasks
                    .filter((task) => task.status === status)
                    .map((task) => (
                      <li key={task.id}>
                        <button
                          type="button"
                          onClick={() => setOpenId(task.id)}
                          className="w-full rounded-lg border border-border/60 bg-card/80 px-2 py-1.5 text-right text-[11px] hover:border-primary/40"
                        >
                          <p className="line-clamp-2 font-semibold">{task.title}</p>
                          <p className="mt-1 flex items-center justify-between text-[10px] text-muted-foreground">
                            <span>{nameOf(task.assignee_id)}</span>
                            <span className={isPast(task.due_date) && status !== "done" ? "text-destructive" : ""}>{faDate(task.due_date)}</span>
                          </p>
                        </button>
                      </li>
                    ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </Panel>

      <TaskComposer open={composerOpen} onClose={() => setComposerOpen(false)} auth={auth} data={data} refresh={refresh} setError={setError} />

      {selected && (
        <Modal
          open
          wide
          onClose={() => setOpenId(null)}
          title={selected.title}
          subtitle={`مسئول: ${nameOf(selected.assignee_id)} · ${taskStatusLabels[selected.status]}`}
        >
          <TaskDetail
            task={selected}
            auth={auth}
            data={data}
            nameOf={nameOf}
            refresh={refresh}
            setError={setError}
            onClose={() => setOpenId(null)}
          />
        </Modal>
      )}
    </div>
  );
}

function TaskComposer({
  open,
  onClose,
  auth,
  data,
  refresh,
  setError,
}: {
  open: boolean;
  onClose: () => void;
  auth: PortalAuth;
  data: WorkdeskBundle;
  refresh: () => Promise<void>;
  setError: (error: ApiError) => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assignee, setAssignee] = useState(auth.userId);
  const [priority, setPriority] = useState("normal");
  const [dueDate, setDueDate] = useState("");
  const [projectId, setProjectId] = useState("");
  const [recurrence, setRecurrence] = useState("none");
  const [files, setFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const [localError, setLocalError] = useState<ApiError>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectFiles = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    if (!selected.length) return;

    const valid = selected.filter(isAllowedTaskFile);
    const rejected = selected.length - valid.length;
    if (valid.length) setFiles((current) => [...current, ...valid]);
    setLocalError(
      rejected
        ? {
            message: "فقط عکس، PDF و سندهای رایج با حجم حداکثر ۱۰ مگابایت قابل پیوست هستند.",
            technical: "",
          }
        : null,
    );
  };

  const submit = async () => {
    if (!title.trim()) {
      setLocalError({ message: "عنوان کار را وارد کنید.", technical: "" });
      return;
    }
    if (files.some((file) => !isAllowedTaskFile(file))) {
      setLocalError({
        message: "فقط عکس، PDF و سندهای رایج با حجم حداکثر ۱۰ مگابایت قابل پیوست هستند.",
        technical: "",
      });
      return;
    }
    setSaving(true);
    try {
      const uploadedAttachments: TaskAttachment[] = [];
      const uploadTimestamp = Date.now();
      for (const [index, file] of files.entries()) {
        const path = `tasks/${uploadTimestamp + index}_${safeTaskFileName(file.name)}`;
        const uploaded = await uploadViaServer("finance-docs", path, file);
        if (!uploaded) {
          setLocalError({
            message: `بارگذاری فایل «${file.name}» انجام نشد؛ اتصال را بررسی و دوباره تلاش کنید.`,
            technical: "",
          });
          return;
        }
        uploadedAttachments.push({
          id: crypto.randomUUID(),
          name: file.name,
          path,
          size: file.size,
          type: file.type || "application/octet-stream",
          uploaded_at: new Date().toISOString(),
        });
      }
      await createTask({
        title: title.trim(),
        description,
        assignee_id: assignee,
        priority,
        due_date: dueDate || null,
        project_id: projectId || null,
        recurrence,
        attachments: uploadedAttachments,
      });
      setTitle("");
      setDescription("");
      setDueDate("");
      setProjectId("");
      setFiles([]);
      await refresh();
      onClose();
    } catch (cause) {
      const error = toApiError(cause, "ثبت کار انجام نشد.");
      setLocalError(error);
      setError(error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="کار جدید"
      footer={
        <Button size="sm" className="rounded-xl" disabled={saving} onClick={() => void submit()}>
          {saving ? "در حال ثبت…" : "ثبت کار"}
        </Button>
      }
    >
      {localError && <ErrorNotice error={localError} onClose={() => setLocalError(null)} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Field label="عنوان">
            <TextInput value={title} onChange={(event) => setTitle(event.target.value)} />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label="شرح">
            <TextArea rows={3} value={description} onChange={(event) => setDescription(event.target.value)} />
          </Field>
        </div>
        <Field label="مسئول">
          <PersonSelect value={assignee} onChange={setAssignee} people={data.people} />
        </Field>
        <Field label="اولویت">
          <SelectInput value={priority} onChange={setPriority} options={priorityOptions} />
        </Field>
        <Field label="مهلت">
          <FaDateInput value={dueDate} onChange={setDueDate} ariaLabel="مهلت کار" />
        </Field>
        <Field label="تکرار">
          <SelectInput
            value={recurrence}
            onChange={setRecurrence}
            options={[
              { value: "none", label: "بدون تکرار" },
              { value: "daily", label: "روزانه" },
              { value: "weekly", label: "هفتگی" },
              { value: "monthly", label: "ماهانه" },
            ]}
          />
        </Field>
        <div className="space-y-2 sm:col-span-2">
          <p className="text-xs font-semibold text-muted-foreground">فایل‌ها و پیوست‌ها</p>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept={TASK_ATTACHMENT_ACCEPT}
            className="sr-only"
            aria-label="انتخاب فایل‌های پیوست"
            onChange={selectFiles}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-xl"
            disabled={saving}
            onClick={() => fileInputRef.current?.click()}
          >
            <Paperclip className="size-4" />
            انتخاب فایل
          </Button>
          <p className="text-[11px] text-muted-foreground">
            عکس، PDF و سندهای رایج؛ حداکثر ۱۰ مگابایت برای هر فایل.
          </p>
          {files.length > 0 && (
            <ul className="space-y-1.5">
              {files.map((file, index) => (
                <li
                  key={`${file.name}-${file.size}-${file.lastModified}-${index}`}
                  className="flex min-w-0 items-center gap-2 rounded-lg border border-border/60 bg-secondary/30 px-2 py-1.5"
                >
                  <FileText className="size-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1 truncate" title={file.name}>
                    {file.name}
                  </span>
                  <span className="shrink-0 text-[10px] text-muted-foreground">
                    {taskFileSize(file.size)}
                  </span>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="size-7 shrink-0"
                    disabled={saving}
                    aria-label={`حذف فایل ${file.name}`}
                    title="حذف فایل"
                    onClick={() => setFiles((current) => current.filter((_, fileIndex) => fileIndex !== index))}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="sm:col-span-2">
          <Field label="پروژه">
            <SelectInput
              value={projectId}
              onChange={setProjectId}
              options={[{ value: "", label: "بدون پروژه" }, ...data.projects.map((p) => ({ value: p.id, label: p.name }))]}
            />
          </Field>
        </div>
      </div>
    </Modal>
  );
}

function TaskEditForm({
  task,
  data,
  busy,
  onSave,
  onCancel,
}: {
  task: TaskRow;
  data: WorkdeskBundle;
  busy: boolean;
  onSave: (patch: Record<string, unknown>) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description);
  const [priority, setPriority] = useState(task.priority || "normal");
  const [dueDate, setDueDate] = useState(task.due_date ?? "");
  const [assignee, setAssignee] = useState(task.assignee_id);
  const [projectId, setProjectId] = useState(task.project_id ?? "");

  return (
    <div className="grid gap-3 rounded-xl border border-primary/30 bg-primary/5 p-3 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <Field label="عنوان">
          <TextInput value={title} onChange={(event) => setTitle(event.target.value)} />
        </Field>
      </div>
      <div className="sm:col-span-2">
        <Field label="شرح">
          <TextArea rows={3} value={description} onChange={(event) => setDescription(event.target.value)} />
        </Field>
      </div>
      <Field label="مسئول">
        <PersonSelect value={assignee} onChange={setAssignee} people={data.people} />
      </Field>
      <Field label="اولویت">
        <SelectInput value={priority} onChange={setPriority} options={priorityOptions} />
      </Field>
      <Field label="مهلت">
        <FaDateInput value={dueDate} onChange={setDueDate} ariaLabel="مهلت کار" />
      </Field>
      <Field label="پروژه">
        <SelectInput
          value={projectId}
          onChange={setProjectId}
          options={[{ value: "", label: "بدون پروژه" }, ...data.projects.map((p) => ({ value: p.id, label: p.name }))]}
        />
      </Field>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button size="sm" variant="ghost" className="rounded-xl" disabled={busy} onClick={onCancel}>
          انصراف
        </Button>
        <Button
          size="sm"
          className="gap-1.5 rounded-xl"
          disabled={busy || !title.trim()}
          onClick={() =>
            onSave({
              title: title.trim(),
              description,
              priority,
              due_date: dueDate || null,
              assignee_id: assignee,
              project_id: projectId || null,
            })
          }
        >
          <Save className="size-3.5" /> ذخیرهٔ تغییرات
        </Button>
      </div>
    </div>
  );
}

function TaskDetail({
  task,
  auth,
  data,
  nameOf,
  refresh,
  setError,
  onClose,
}: {
  task: TaskRow;
  auth: PortalAuth;
  data: WorkdeskBundle;
  nameOf: (id: string | null | undefined) => string;
  refresh: () => Promise<void>;
  setError: (error: ApiError) => void;
  onClose: () => void;
}) {
  const referrals = data.referrals.filter((referral) => referral.task_id === task.id);
  const results = data.results.filter((result) => result.target_kind === "task" && result.target_id === task.id);
  const comments = data.comments.filter((comment) => comment.entity_kind === "task" && comment.entity_id === task.id);
  const attachments = taskAttachments(task);
  const canEditRecords = canManageRecord(
    auth.role,
    "workdesk",
    auth.permissions,
    auth.recordPermissions,
    "edit",
  );
  const canDeleteRecords = canManageRecord(
    auth.role,
    "workdesk",
    auth.permissions,
    auth.recordPermissions,
    "delete",
  );
  const [status, setStatus] = useState<TaskStatus>(task.status);
  const [progress, setProgress] = useState(task.progress);
  const [resultKind, setResultKind] = useState<ResultKind>("done");
  const [resultBody, setResultBody] = useState("");
  const [referTo, setReferTo] = useState("");
  const [referAction, setReferAction] = useState<ReferralAction>("act");
  const [instruction, setInstruction] = useState("");
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [fileAction, setFileAction] = useState<string | null>(null);

  const run = async (work: () => Promise<void>, fallback: string) => {
    setBusy(true);
    try {
      await work();
      await refresh();
    } catch (cause) {
      setError(toApiError(cause, fallback));
    } finally {
      setBusy(false);
    }
  };

  const viewAttachment = async (attachment: TaskAttachment) => {
    setFileAction(`${attachment.id}:view`);
    try {
      const url = await fileUrlViaServer("finance-docs", attachment.path);
      if (!url) {
        setError({ message: "بازکردن فایل انجام نشد؛ دسترسی یا اتصال را بررسی کنید.", technical: "" });
        return;
      }

      const previewWindow = window.open(url, "_blank");
      if (previewWindow) {
        previewWindow.opener = null;
        window.setTimeout(() => URL.revokeObjectURL(url), 5 * 60 * 1000);
      } else {
        const link = document.createElement("a");
        link.href = url;
        link.download = attachment.name;
        link.rel = "noopener";
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
      }
    } catch (cause) {
      setError(toApiError(cause, "بازکردن فایل انجام نشد؛ دسترسی یا اتصال را بررسی کنید."));
    } finally {
      setFileAction(null);
    }
  };

  const downloadAttachment = async (attachment: TaskAttachment) => {
    setFileAction(`${attachment.id}:download`);
    try {
      const url = await fileUrlViaServer("finance-docs", attachment.path);
      if (!url) {
        setError({ message: "دانلود فایل انجام نشد؛ دسترسی یا اتصال را بررسی کنید.", technical: "" });
        return;
      }
      const link = document.createElement("a");
      link.href = url;
      link.download = attachment.name;
      link.rel = "noopener";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
    } finally {
      setFileAction(null);
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-border bg-secondary/30 px-3 py-2">
        <p className="text-[11px] text-muted-foreground">ویرایش یا حذف کار از همین کادر انجام می‌شود.</p>
        <div className="flex items-center gap-1.5">
          {canEditRecords && (
            <Button
              size="sm"
              variant={editing ? "default" : "outline"}
              className="h-7 gap-1 rounded-lg text-[11px]"
              aria-expanded={editing}
              onClick={() => setEditing((value) => !value)}
            >
              <Pencil className="size-3.5" />
              {editing ? "بستن ویرایش" : "ویرایش کار"}
            </Button>
          )}
          {canDeleteRecords && (
            <DeleteButton
              label="حذف کار"
              busy={busy}
              onConfirm={async () => {
                try {
                  await deleteRecord("desk_tasks", task.id);
                  await refresh();
                  onClose();
                } catch (cause) {
                  setError(toApiError(cause, "حذف کار انجام نشد."));
                }
              }}
            />
          )}
        </div>
      </div>

      {editing && (
        <TaskEditForm
          task={task}
          data={data}
          busy={busy}
          onCancel={() => setEditing(false)}
          onSave={(patch) =>
            void run(async () => {
              await updateTask(task.id, patch);
              setEditing(false);
            }, "ویرایش کار انجام نشد.")
          }
        />
      )}

      {task.description && <p className="rounded-xl bg-secondary/40 p-3 leading-6 whitespace-pre-wrap">{task.description}</p>}
      <div className="grid gap-2 rounded-xl border border-border/60 p-3 sm:grid-cols-3">
        <div>
          <p className="text-[10px] text-muted-foreground">وضعیت</p>
          <SelectInput value={status} onChange={(value) => setStatus(value as TaskStatus)} options={statusOptions} className="mt-1 h-9" disabled={!canEditRecords} />
        </div>
        <div>
          <p className="text-[10px] text-muted-foreground">پیشرفت: {faNumber(progress)}٪</p>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={progress}
            onChange={(event) => setProgress(Number(event.target.value))}
            className="mt-3 w-full accent-[var(--primary)]"
            aria-label="درصد پیشرفت"
            disabled={!canEditRecords}
          />
        </div>
        <div className="flex items-end">
          <Button
            size="sm"
            className="w-full rounded-xl gap-1.5"
            disabled={busy || !canEditRecords}
            onClick={() =>
              void run(
                () =>
                  updateTask(task.id, {
                    status,
                    progress,
                    done: status === "done",
                    completed_at: status === "done" ? new Date().toISOString() : null,
                  }),
                "به‌روزرسانی کار انجام نشد.",
              )
            }
          >
            <CheckCircle2 className="size-4" /> ذخیره
          </Button>
        </div>
      </div>

      <section className="space-y-2">
        <h3 className="font-display text-sm font-bold">فایل‌ها و پیوست‌ها</h3>
        {attachments.length === 0 ? (
          <p className="text-muted-foreground">فایلی برای این کار ثبت نشده است.</p>
        ) : (
          <ul className="space-y-1.5">
            {attachments.map((attachment) => {
              const AttachmentIcon = taskAttachmentIcon(attachment);
              return (
                <li
                  key={attachment.id}
                  className="flex flex-wrap items-center gap-2 rounded-xl border border-border/60 bg-secondary/30 p-2"
                >
                  <AttachmentIcon className="size-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold" title={attachment.name}>
                      {attachment.name}
                    </p>
                    <p className="text-[10px] text-muted-foreground">{taskFileSize(attachment.size)}</p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="rounded-lg"
                    disabled={fileAction !== null}
                    onClick={() => void viewAttachment(attachment)}
                  >
                    <Printer className="size-4" />
                    مشاهده / پرینت
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="rounded-lg"
                    disabled={fileAction !== null}
                    onClick={() => void downloadAttachment(attachment)}
                  >
                    <Download className="size-4" />
                    دانلود
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="space-y-2">
        <h3 className="font-display text-sm font-bold">ارجاع به</h3>
        {referrals.length === 0 ? (
          <p className="text-muted-foreground">ارجاعی ثبت نشده است.</p>
        ) : (
          <ul className="space-y-1">
            {referrals.map((referral) => (
              <li key={referral.id} className="flex flex-wrap items-center gap-1.5 rounded-lg bg-secondary/40 px-2 py-1">
                <span className="font-semibold">
                  {nameOf(referral.from_user_id)} ← {nameOf(referral.to_user_id)}
                </span>
                <Chip>{referralActionLabels[referral.action_kind]}</Chip>
                <Chip className={isPast(referral.due_date) && openReferralStatuses.includes(referral.status) ? "bg-destructive/12 text-destructive" : undefined}>
                  {faDate(referral.due_date)}
                </Chip>
              </li>
            ))}
          </ul>
        )}
        <div className="grid gap-2 sm:grid-cols-3">
          <PersonSelect value={referTo} onChange={setReferTo} people={data.people} exclude={auth.userId} />
          <SelectInput value={referAction} onChange={(value) => setReferAction(value as ReferralAction)} options={actionOptions} />
          <Button
            size="sm"
            className="rounded-xl"
            disabled={!referTo || busy}
            onClick={() =>
              void run(async () => {
                await createReferrals({
                  taskId: task.id,
                  fromUserId: auth.userId,
                  toUserIds: [referTo],
                  actionKind: referAction,
                  instruction,
                  dueDate: null,
                });
                setReferTo("");
                setInstruction("");
              }, "ثبت ارجاع انجام نشد.")
            }
          >
            ارجاع
          </Button>
        </div>
        <TextInput value={instruction} onChange={(event) => setInstruction(event.target.value)} placeholder="دستور ارجاع (اختیاری)" />
      </section>

      <section className="space-y-2">
        <h3 className="font-display text-sm font-bold">نتیجه</h3>
        {results.length === 0 ? (
          <p className="text-muted-foreground">نتیجه‌ای ثبت نشده است.</p>
        ) : (
          results.map((result) => (
            <p key={result.id} className="rounded-lg bg-secondary/40 px-2 py-1">
              {resultKindLabels[result.kind]} — {faDate(result.happened_at)} — {result.body}
            </p>
          ))
        )}
        <div className="grid gap-2 sm:grid-cols-2">
          <SelectInput value={resultKind} onChange={(value) => setResultKind(value as ResultKind)} options={resultOptions} />
          <Button
            size="sm"
            className="rounded-xl"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                await createResult({
                  targetKind: "task",
                  targetId: task.id,
                  kind: resultKind,
                  body: resultBody,
                  happenedAt: TODAY,
                  documentRef: "",
                });
                if (resultKind === "done") await updateTask(task.id, { status: "done", done: true, progress: 100 });
                setResultBody("");
              }, "ثبت نتیجه انجام نشد.")
            }
          >
            ثبت نتیجه
          </Button>
        </div>
        <TextArea rows={2} value={resultBody} onChange={(event) => setResultBody(event.target.value)} placeholder="متن نتیجه" />
      </section>

      <section className="space-y-2">
        <h3 className="font-display text-sm font-bold">یادداشت‌ها</h3>
        {comments.map((item) => (
          <p key={item.id} className="rounded-lg bg-secondary/40 px-2 py-1">
            <span className="font-semibold">{nameOf(item.created_by)}: </span>
            {item.body}
          </p>
        ))}
        <div className="flex gap-2">
          <TextInput value={comment} onChange={(event) => setComment(event.target.value)} placeholder="یادداشت…" />
          <Button
            size="sm"
            className="rounded-xl"
            disabled={!comment.trim() || busy}
            onClick={() =>
              void run(async () => {
                await addComment({ entityKind: "task", entityId: task.id, body: comment.trim(), mentions: [] });
                setComment("");
              }, "ثبت یادداشت انجام نشد.")
            }
          >
            ثبت
          </Button>
        </div>
      </section>

      {task.status !== "done" && isPast(task.due_date) && (
        <p className="flex items-center gap-1.5 rounded-xl bg-destructive/10 px-3 py-2 text-destructive">
          <Siren className="size-4" /> این کار از مهلت گذشته است.
        </p>
      )}
    </div>
  );
}
