import { useMemo, useState } from "react";
import { CalendarClock, Pencil, Plus, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FaDateInput } from "@/components/ui/fa-date-input";
import type { PortalAuth } from "@/components/portal/auth-context";
import { canManageRecord } from "@/integrations/supabase/roles";
import {
  faDate,
  faDateTime,
  faNumber,
  followMethodLabels,
  followMethods,
  followTargetLabels,
  followTargets,
  isPast,
  type FollowMethod,
  type FollowTarget,
  type FollowUpRow,
} from "@/lib/workdesk";
import { createFollowUp, deleteRecord, logFollowUp, toApiError, updateFollowUp, type ApiError } from "./api";
import type { WorkdeskBundle } from "./WorkDeskCenter";
import { Chip, DeleteButton, Empty, ErrorNotice, Field, Modal, Panel, PersonSelect, SelectInput, TextArea, TextInput, TODAY } from "./ui";

type Props = {
  auth: PortalAuth;
  data: WorkdeskBundle;
  nameOf: (id: string | null | undefined) => string;
  refresh: () => Promise<void>;
  setError: (error: ApiError) => void;
};

type Bucket = "today" | "tomorrow" | "late" | "none" | "done";

const bucketLabels: Record<Bucket, string> = {
  today: "امروز",
  tomorrow: "فردا",
  late: "دیرکرد",
  none: "بدون تاریخ",
  done: "بسته‌شده",
};

const tomorrow = () => {
  const date = new Date(`${TODAY}T00:00:00`);
  date.setDate(date.getDate() + 1);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tehran" }).format(date);
};

const targetOptions = followTargets.map((target) => ({ value: target, label: followTargetLabels[target] }));
const methodOptions = followMethods.map((method) => ({ value: method, label: followMethodLabels[method] }));

export function FollowUpsWorkspace({ auth, data, nameOf, refresh, setError }: Props) {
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
  const [bucket, setBucket] = useState<Bucket>("today");
  const [composerOpen, setComposerOpen] = useState(false);
  const [logTarget, setLogTarget] = useState<FollowUpRow | null>(null);
  const [editTarget, setEditTarget] = useState<FollowUpRow | null>(null);
  const [localError, setLocalError] = useState<ApiError>(null);

  const tomorrowKey = tomorrow();
  const mine = useMemo(
    () => data.followUps.filter((item) => item.owner_id === auth.userId || item.created_by === auth.userId),
    [auth.userId, data.followUps],
  );

  const items = useMemo(() => {
    return mine.filter((item) => {
      if (bucket === "done") return item.status === "done";
      if (item.status !== "open") return false;
      if (bucket === "today") return item.next_date === TODAY;
      if (bucket === "tomorrow") return item.next_date === tomorrowKey;
      if (bucket === "late") return !!item.next_date && item.next_date < TODAY;
      return !item.next_date;
    });
  }, [bucket, mine, tomorrowKey]);

  const counts = {
    today: mine.filter((item) => item.status === "open" && item.next_date === TODAY).length,
    tomorrow: mine.filter((item) => item.status === "open" && item.next_date === tomorrowKey).length,
    late: mine.filter((item) => item.status === "open" && item.next_date && item.next_date < TODAY).length,
    none: mine.filter((item) => item.status === "open" && !item.next_date).length,
    done: mine.filter((item) => item.status === "done").length,
  };

  return (
    <div className="space-y-4">
      <Panel
        title="پیگیری‌ها"
        subtitle="به‌تفکیک امروز، فردا، دیرکرد و بدون تاریخ"
        actions={
          <Button size="sm" className="gap-1.5 rounded-xl" onClick={() => setComposerOpen(true)}>
            <Plus className="size-4" /> پیگیری جدید
          </Button>
        }
      >
        {localError && <ErrorNotice error={localError} onClose={() => setLocalError(null)} />}
        <div className="mb-3 flex flex-wrap gap-1.5">
          {(Object.keys(bucketLabels) as Bucket[]).map((key) => (
            <Button
              key={key}
              size="sm"
              variant={bucket === key ? "default" : "outline"}
              className="rounded-xl gap-1.5"
              aria-pressed={bucket === key}
              onClick={() => setBucket(key)}
            >
              {bucketLabels[key]}
              <span className="rounded-full bg-black/10 px-1.5 text-[10px] tabular-nums">{faNumber(counts[key])}</span>
            </Button>
          ))}
        </div>

        {items.length === 0 ? (
          <Empty>موردی در این بخش نیست.</Empty>
        ) : (
          <ul className="max-h-[60vh] space-y-2 overflow-y-auto">
            {items.map((item) => {
              const logs = data.followUpLogs.filter((log) => log.follow_up_id === item.id);
              const late = item.status === "open" && isPast(item.next_date);
              return (
                <li
                  key={item.id}
                  className={`rounded-2xl border p-3 text-xs ${late ? "border-destructive/40 bg-destructive/5" : "border-border/60 bg-card/70"}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold">{item.title || followTargetLabels[item.target_kind]}</p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Chip>{followTargetLabels[item.target_kind]}</Chip>
                      <Chip>{followMethodLabels[item.method]}</Chip>
                      <Chip className={late ? "bg-destructive/12 text-destructive" : undefined}>
                        <CalendarClock className="size-3" /> {faDate(item.next_date)}
                      </Chip>
                      <Chip>{faNumber(item.attempts)} بار</Chip>
                    </div>
                  </div>
                  <p className="mt-1 text-muted-foreground">مسئول: {nameOf(item.owner_id)}</p>
                  {item.notes && <p className="mt-1 leading-6">{item.notes}</p>}
                  {logs.length > 0 && (
                    <details className="mt-1.5 rounded-lg bg-secondary/40 px-2 py-1">
                      <summary className="cursor-pointer text-[11px] font-semibold text-muted-foreground">
                        {faNumber(logs.length)} تماس ثبت‌شده
                      </summary>
                      <ul className="mt-1 space-y-1">
                        {logs.map((log) => (
                          <li key={log.id} className="flex items-center justify-between gap-2">
                            <span className="min-w-0">
                              {faDate(log.happened_at)} — {log.contact} — {log.outcome || log.summary}
                            </span>
                            {canDeleteRecords && (
                              <DeleteButton
                                label="حذف تماس"
                                onConfirm={async () => {
                                  try {
                                    await deleteRecord("follow_up_logs", log.id);
                                    await refresh();
                                  } catch (cause) {
                                    const error = toApiError(cause, "حذف تماس انجام نشد.");
                                    setLocalError(error);
                                    setError(error);
                                  }
                                }}
                              />
                            )}
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {item.status === "open" && (
                      <Button size="sm" variant="outline" className="h-7 rounded-lg text-[11px]" onClick={() => setLogTarget(item)}>
                        ثبت تماس بعدی
                      </Button>
                    )}
                    {canEditRecords && <Button
                      size="sm"
                      variant="outline"
                      className="h-7 gap-1 rounded-lg text-[11px]"
                      onClick={() => setEditTarget(item)}
                    >
                      <Pencil className="size-3.5" /> ویرایش
                    </Button>}
                    {canDeleteRecords && (
                      <DeleteButton
                        label="حذف پیگیری"
                        onConfirm={async () => {
                          try {
                            await deleteRecord("follow_ups", item.id);
                            await refresh();
                          } catch (cause) {
                            const error = toApiError(cause, "حذف پیگیری انجام نشد.");
                            setLocalError(error);
                            setError(error);
                          }
                        }}
                      />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      <FollowUpComposer
        open={composerOpen}
        onClose={() => setComposerOpen(false)}
        auth={auth}
        data={data}
        refresh={refresh}
        setError={setError}
      />

      {editTarget && (
        <FollowUpEditModal
          item={editTarget}
          data={data}
          onClose={() => setEditTarget(null)}
          onSubmit={async (patch) => {
            if (!canEditRecords) return;
            try {
              await updateFollowUp(editTarget.id, patch);
              await refresh();
              setEditTarget(null);
            } catch (cause) {
              const error = toApiError(cause, "ویرایش پیگیری انجام نشد.");
              setLocalError(error);
              setError(error);
            }
          }}
        />
      )}

      {logTarget && (
        <LogModal
          item={logTarget}
          onClose={() => setLogTarget(null)}
          onSubmit={async (values) => {
            try {
              await logFollowUp({ followUpId: logTarget.id, attempts: logTarget.attempts + 1, ...values });
              await refresh();
              setLogTarget(null);
            } catch (cause) {
              const error = toApiError(cause, "ثبت پیگیری انجام نشد.");
              setLocalError(error);
              setError(error);
            }
          }}
        />
      )}

      <p className="text-center text-[10px] text-muted-foreground">
        آخرین به‌روزرسانی: {faDateTime(new Date())} — پیگیری خودکار چک و پیش‌فاکتور در گزارش‌ها دیده می‌شود.
      </p>
    </div>
  );
}

function FollowUpComposer({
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
  const [targetKind, setTargetKind] = useState<FollowTarget>("letter");
  const [targetId, setTargetId] = useState("");
  const [title, setTitle] = useState("");
  const [owner, setOwner] = useState(auth.userId);
  const [nextDate, setNextDate] = useState(TODAY);
  const [method, setMethod] = useState<FollowMethod>("phone");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [localError, setLocalError] = useState<ApiError>(null);

  const targets =
    targetKind === "letter"
      ? data.letters.map((letter) => ({ value: letter.id, label: `${letter.letter_number} — ${letter.subject}` }))
      : targetKind === "task"
        ? data.tasks.map((task) => ({ value: task.id, label: task.title }))
        : data.projects.map((project) => ({ value: project.id, label: project.name }));

  const submit = async () => {
    if (!title.trim()) {
      setLocalError({ message: "موضوع پیگیری را وارد کنید.", technical: "" });
      return;
    }
    setSaving(true);
    try {
      await createFollowUp({
        targetKind,
        targetId: targetId || null,
        title: title.trim(),
        ownerId: owner,
        nextDate: nextDate || null,
        method,
        notes,
      });
      setTitle("");
      setNotes("");
      await refresh();
      onClose();
    } catch (cause) {
      const error = toApiError(cause, "ثبت پیگیری انجام نشد.");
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
      title="پیگیری جدید"
      footer={
        <Button size="sm" className="rounded-xl" disabled={saving} onClick={() => void submit()}>
          {saving ? "در حال ثبت…" : "ثبت"}
        </Button>
      }
    >
      {localError && <ErrorNotice error={localError} onClose={() => setLocalError(null)} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="موضوع پیگیری">
          <TextInput value={title} onChange={(event) => setTitle(event.target.value)} />
        </Field>
        <Field label="نوع هدف">
          <SelectInput
            value={targetKind}
            onChange={(value) => {
              setTargetKind(value as FollowTarget);
              setTargetId("");
            }}
            options={targetOptions}
          />
        </Field>
        <Field label="مورد مرتبط">
          <SelectInput value={targetId} onChange={setTargetId} options={[{ value: "", label: "بدون مورد" }, ...targets]} />
        </Field>
        <Field label="مسئول">
          <PersonSelect value={owner} onChange={setOwner} people={data.people} />
        </Field>
        <Field label="تاریخ بعدی">
          <FaDateInput value={nextDate} onChange={setNextDate} ariaLabel="تاریخ پیگیری بعدی" />
        </Field>
        <Field label="روش">
          <SelectInput value={method} onChange={(value) => setMethod(value as FollowMethod)} options={methodOptions} />
        </Field>
        <div className="sm:col-span-2">
          <Field label="توضیح">
            <TextArea rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} />
          </Field>
        </div>
      </div>
    </Modal>
  );
}

function FollowUpEditModal({
  item,
  data,
  onClose,
  onSubmit,
}: {
  item: FollowUpRow;
  data: WorkdeskBundle;
  onClose: () => void;
  onSubmit: (patch: Record<string, unknown>) => Promise<void>;
}) {
  const [title, setTitle] = useState(item.title);
  const [owner, setOwner] = useState(item.owner_id);
  const [nextDate, setNextDate] = useState(item.next_date ?? "");
  const [method, setMethod] = useState<FollowMethod>(item.method);
  const [notes, setNotes] = useState(item.notes);
  const [busy, setBusy] = useState(false);

  return (
    <Modal
      open
      onClose={onClose}
      title="ویرایش پیگیری"
      subtitle={item.title || followTargetLabels[item.target_kind]}
      footer={
        <Button
          size="sm"
          className="gap-1.5 rounded-xl"
          disabled={busy || !title.trim()}
          onClick={() => {
            setBusy(true);
            void onSubmit({
              title: title.trim(),
              owner_id: owner,
              next_date: nextDate || null,
              method,
              notes,
            }).finally(() => setBusy(false));
          }}
        >
          <Save className="size-3.5" /> ذخیرهٔ تغییرات
        </Button>
      }
    >
      <div className="grid gap-3 text-xs sm:grid-cols-2">
        <Field label="موضوع پیگیری">
          <TextInput value={title} onChange={(event) => setTitle(event.target.value)} />
        </Field>
        <Field label="مسئول">
          <PersonSelect value={owner} onChange={setOwner} people={data.people} />
        </Field>
        <Field label="تاریخ بعدی">
          <FaDateInput value={nextDate} onChange={setNextDate} ariaLabel="تاریخ پیگیری بعدی" />
        </Field>
        <Field label="روش">
          <SelectInput value={method} onChange={(value) => setMethod(value as FollowMethod)} options={methodOptions} />
        </Field>
        <div className="sm:col-span-2">
          <Field label="توضیح">
            <TextArea rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} />
          </Field>
        </div>
      </div>
    </Modal>
  );
}

function LogModal({
  item,
  onClose,
  onSubmit,
}: {
  item: FollowUpRow;
  onClose: () => void;
  onSubmit: (values: {
    happenedAt: string;
    contact: string;
    summary: string;
    outcome: string;
    nextDate: string | null;
  }) => Promise<void>;
}) {
  const [contact, setContact] = useState("");
  const [summary, setSummary] = useState("");
  const [outcome, setOutcome] = useState("");
  const [nextDate, setNextDate] = useState(item.next_date ?? "");
  const [busy, setBusy] = useState(false);

  return (
    <Modal
      open
      onClose={onClose}
      title="ثبت تماس پیگیری"
      subtitle={item.title || followTargetLabels[item.target_kind]}
      footer={
        <Button
          size="sm"
          className="rounded-xl"
          disabled={busy || !summary.trim()}
          onClick={() => {
            setBusy(true);
            void onSubmit({
              happenedAt: TODAY,
              contact,
              summary: summary.trim(),
              outcome,
              nextDate: nextDate || null,
            }).finally(() => setBusy(false));
          }}
        >
          ثبت
        </Button>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2 text-xs">
        <Field label="با چه کسی">
          <TextInput value={contact} onChange={(event) => setContact(event.target.value)} />
        </Field>
        <Field label="تاریخ بعدی" hint="خالی بگذارید تا پیگیری تمام شود.">
          <FaDateInput value={nextDate} onChange={setNextDate} ariaLabel="تاریخ پیگیری بعدی" />
        </Field>
        <div className="sm:col-span-2">
          <Field label="چه گفته شد">
            <TextArea rows={3} value={summary} onChange={(event) => setSummary(event.target.value)} />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label="نتیجهٔ این بار">
            <TextInput value={outcome} onChange={(event) => setOutcome(event.target.value)} />
          </Field>
        </div>
      </div>
    </Modal>
  );
}
