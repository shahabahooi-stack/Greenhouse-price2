import { useMemo, useState } from "react";
import { FilePlus2, Filter, GitBranch, Pencil, Printer, Save, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FaDateInput } from "@/components/ui/fa-date-input";
import type { PortalAuth } from "@/components/portal/auth-context";
import {
  buildChainSummary,
  buildReferralTree,
  canDo,
  chainStats,
  chainTimeline,
  confidentialityLabels,
  faDate,
  faDateTime,
  faNumber,
  isPast,
  letterClosureBlocker,
  letterKindLabels,
  letterStatusLabels,
  letterStatusTone,
  openReferralStatuses,
  referralActionLabels,
  referralActions,
  referralStatusLabels,
  resultKindLabels,
  resultKinds,
  urgencyLabels,
  type LetterRow,
  type LetterStatus,
  type ReferralAction,
  type ResultKind,
  type ResultRow,
} from "@/lib/workdesk";
import {
  addComment,
  createLetter,
  createReferrals,
  createResult,
  deleteRecord,
  saveChainSummary,
  toApiError,
  updateLetter,
  updateReferral,
  type ApiError,
} from "./api";
import type { WorkdeskBundle } from "./WorkDeskCenter";
import {
  ChainTimeline,
  ChainTree,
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

type Props = {
  auth: PortalAuth;
  data: WorkdeskBundle;
  nameOf: (id: string | null | undefined) => string;
  refresh: () => Promise<void>;
  setError: (error: ApiError) => void;
};

const jalaliToday = () =>
  new Intl.DateTimeFormat("fa-IR-u-ca-persian", { year: "numeric", month: "2-digit", day: "2-digit" }).format(
    new Date(),
  );

const kindOptions = Object.entries(letterKindLabels).map(([value, label]) => ({ value, label }));
const statusOptions = Object.entries(letterStatusLabels).map(([value, label]) => ({ value, label }));
const confidentialityOptions = Object.entries(confidentialityLabels).map(([value, label]) => ({ value, label }));
const urgencyOptions = Object.entries(urgencyLabels).map(([value, label]) => ({ value, label }));
const actionOptions = referralActions.map((action) => ({ value: action, label: referralActionLabels[action] }));
const resultOptions = resultKinds.map((kind) => ({ value: kind, label: resultKindLabels[kind] }));

export function LettersWorkspace({ auth, data, nameOf, refresh, setError }: Props) {
  const [query, setQuery] = useState("");
  const [filterKind, setFilterKind] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [mineOnly, setMineOnly] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [printOpen, setPrintOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<ApiError>(null);

  const canCreate = canDo(data.permissions, auth.role, "letters.create");
  const selected = data.letters.find((letter) => letter.id === selectedId) ?? null;
  /* هر کس اشتباه ثبت خودش را حذف می‌کند؛ مدیر همهٔ نامه‌ها را */
  const canDelete = (owner: string | null | undefined) => auth.role === "admin" || owner === auth.userId;

  const removeLetter = async (letter: LetterRow) => {
    try {
      await deleteRecord("official_letters", letter.id);
      setSelectedId(null);
      await refresh();
    } catch (cause) {
      setError(toApiError(cause, "حذف نامه انجام نشد."));
    }
  };

  const letters = useMemo(() => {
    const needle = query.trim();
    return data.letters.filter((letter) => {
      if (filterKind && letter.letter_kind !== filterKind) return false;
      if (filterStatus && letter.status !== filterStatus) return false;
      if (mineOnly && letter.created_by !== auth.userId) return false;
      if (!needle) return true;
      return [letter.letter_number, letter.subject, letter.body, letter.recipient, letter.sender_name, letter.category]
        .join(" ")
        .includes(needle);
    });
  }, [auth.userId, data.letters, filterKind, filterStatus, mineOnly, query]);

  return (
    <div className="space-y-4">
      <Panel
        title="فهرست نامه‌ها"
        subtitle={`${faNumber(letters.length)} نامه از ${faNumber(data.letters.length)} مورد قابل مشاهده`}
        actions={
          <Button size="sm" className="gap-1.5 rounded-xl" disabled={!canCreate} onClick={() => setComposerOpen(true)}>
            <FilePlus2 className="size-4" />
            ثبت نامه
          </Button>
        }
      >
        <div className="mb-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative sm:col-span-2">
            <Search className="absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <TextInput
              className="pr-9"
              placeholder="جستجو در شماره، موضوع، متن، فرستنده…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="جستجوی نامه"
            />
          </div>
          <SelectInput value={filterKind} onChange={setFilterKind} options={[{ value: "", label: "همهٔ انواع" }, ...kindOptions]} />
          <SelectInput
            value={filterStatus}
            onChange={setFilterStatus}
            options={[{ value: "", label: "همهٔ وضعیت‌ها" }, ...statusOptions]}
          />
          <Button
            variant={mineOnly ? "default" : "outline"}
            className="gap-1.5 rounded-xl"
            onClick={() => setMineOnly((value) => !value)}
            aria-pressed={mineOnly}
          >
            <Filter className="size-4" />
            فقط ثبت‌های من
          </Button>
        </div>

        {letters.length === 0 ? (
          <Empty>نامه‌ای با این فیلتر پیدا نشد.</Empty>
        ) : (
          <div className="max-h-[62vh] overflow-auto rounded-xl border border-border/60">
            <table className="w-full min-w-full text-right text-xs md:min-w-[720px]">
              <thead className="sticky top-0 bg-secondary/80 backdrop-blur">
                <tr className="text-muted-foreground">
                  <th className="px-3 py-2 font-semibold">شماره</th>
                  <th className="px-3 py-2 font-semibold">موضوع</th>
                  <th className="hidden px-3 py-2 font-semibold md:table-cell">نوع</th>
                  <th className="hidden px-3 py-2 font-semibold md:table-cell">طرف مکاتبه</th>
                  <th className="px-3 py-2 font-semibold">وضعیت</th>
                  <th className="px-3 py-2 font-semibold">مهلت</th>
                  <th className="hidden px-3 py-2 font-semibold md:table-cell">تاریخ</th>
                  <th className="w-9 px-1 py-2 font-semibold">
                    <span className="sr-only">حذف</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {letters.map((letter) => {
                  const openReferrals = data.referrals.filter(
                    (referral) => referral.letter_id === letter.id && openReferralStatuses.includes(referral.status),
                  ).length;
                  return (
                    <tr
                      key={letter.id}
                      className="cursor-pointer transition-colors hover:bg-secondary/40"
                      onClick={() => setSelectedId(letter.id)}
                    >
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-[11px]" dir="ltr">
                        {letter.letter_number}
                      </td>
                      <td className="px-3 py-2">
                        <p className="line-clamp-1 font-semibold">{letter.subject || "بدون موضوع"}</p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px] text-muted-foreground">
                          {letter.confidentiality !== "normal" && (
                            <Chip className="bg-destructive/10 text-destructive">
                              {confidentialityLabels[letter.confidentiality]}
                            </Chip>
                          )}
                          {letter.urgency !== "normal" && (
                            <Chip className="bg-amber-500/15 text-amber-700 dark:text-amber-300">
                              {urgencyLabels[letter.urgency]}
                            </Chip>
                          )}
                          {openReferrals > 0 && <span>{faNumber(openReferrals)} ارجاع باز</span>}
                        </p>
                      </td>
                      <td className="hidden whitespace-nowrap px-3 py-2 md:table-cell">{letterKindLabels[letter.letter_kind]}</td>
                      <td className="hidden px-3 py-2 md:table-cell">{letter.recipient || letter.sender_name || "—"}</td>
                      <td className="whitespace-nowrap px-3 py-2">
                        <Chip className={letterStatusTone[letter.status]}>{letterStatusLabels[letter.status]}</Chip>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">
                        <span className={isPast(letter.due_date) && letter.status !== "archived" ? "font-bold text-destructive" : ""}>
                          {faDate(letter.due_date)}
                        </span>
                      </td>
                      <td className="hidden whitespace-nowrap px-3 py-2 text-[11px] md:table-cell">{faDate(letter.letter_date || letter.created_at)}</td>
                      <td className="px-1 py-2" onClick={(event) => event.stopPropagation()}>
                        {canDelete(letter.created_by) && (
                          <DeleteButton
                            label="حذف نامه"
                            onConfirm={async () => {
                              await removeLetter(letter);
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
        )}
      </Panel>

      <LetterComposer
        open={composerOpen}
        onClose={() => setComposerOpen(false)}
        auth={auth}
        data={data}
        setError={setError}
        refresh={refresh}
      />

      {selected && (
        <Modal
          open
          wide
          onClose={() => {
            setSelectedId(null);
            setFormError(null);
          }}
          title={selected.subject || "نامهٔ بدون موضوع"}
          subtitle={`شماره ${selected.letter_number} · ${letterKindLabels[selected.letter_kind]} · ${letterStatusLabels[selected.status]}`}
          footer={
            <>
              {canDelete(selected.created_by) && (
                <DeleteButton
                  label="حذف نامه"
                  onConfirm={async () => {
                    await removeLetter(selected);
                  }}
                />
              )}
              <Button size="sm" variant="outline" className="gap-1.5 rounded-xl" onClick={() => setPrintOpen(true)}>
                <Printer className="size-4" />
                برگ سیر
              </Button>
            </>
          }
        >
          {formError && <ErrorNotice error={formError} onClose={() => setFormError(null)} />}
          <LetterDetail
            letter={selected}
            auth={auth}
            data={data}
            nameOf={nameOf}
            refresh={refresh}
            setError={setFormError}
            busy={busy}
            setBusy={setBusy}
          />
        </Modal>
      )}

      {selected && printOpen && (
        <RouteSheet letter={selected} data={data} nameOf={nameOf} onClose={() => setPrintOpen(false)} />
      )}
    </div>
  );
}

// ---------------------------------------------------------------- ثبت نامه

function LetterComposer({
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
  const [kind, setKind] = useState<"incoming" | "outgoing" | "internal">("incoming");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [letterDate, setLetterDate] = useState(jalaliToday());
  const [recipientName, setRecipientName] = useState("");
  const [recipientId, setRecipientId] = useState("");
  const [senderName, setSenderName] = useState("");
  const [externalNumber, setExternalNumber] = useState("");
  const [externalDate, setExternalDate] = useState("");
  const [confidentiality, setConfidentiality] = useState<"normal" | "confidential" | "secret">("normal");
  const [urgency, setUrgency] = useState<"normal" | "urgent" | "immediate">("normal");
  const [dueDate, setDueDate] = useState("");
  const [category, setCategory] = useState("");
  const [tags, setTags] = useState("");
  const [projectId, setProjectId] = useState("");
  const [saving, setSaving] = useState(false);
  const [localError, setLocalError] = useState<ApiError>(null);

  const reset = () => {
    setKind("incoming");
    setSubject("");
    setBody("");
    setLetterDate(jalaliToday());
    setRecipientName("");
    setRecipientId("");
    setSenderName("");
    setExternalNumber("");
    setExternalDate("");
    setConfidentiality("normal");
    setUrgency("normal");
    setDueDate("");
    setCategory("");
    setTags("");
    setProjectId("");
  };

  const submit = async () => {
    if (!subject.trim()) {
      setLocalError({ message: "موضوع نامه را وارد کنید.", technical: "" });
      return;
    }
    setSaving(true);
    setLocalError(null);
    try {
      await createLetter(
        {
          letter_kind: kind,
          subject: subject.trim(),
          body,
          letter_date: letterDate,
          recipient: recipientName || data.people.find((p) => p.user_id === recipientId)?.display_name || "",
          recipient_ids: recipientId ? [recipientId] : [],
          sender_name: senderName,
          external_number: externalNumber,
          external_date: externalDate,
          confidentiality,
          urgency,
          due_date: dueDate || null,
          category,
          tags: tags
            .split(/[,،]/)
            .map((tag) => tag.trim())
            .filter(Boolean),
          project_id: projectId || null,
          signer_name: "",
          signer_title: "",
          reference_letter_id: null,
        },
        auth.userId,
      );
      reset();
      await refresh();
      onClose();
    } catch (cause) {
      const error = toApiError(cause, "ثبت نامه انجام نشد.");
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
      wide
      title="ثبت نامهٔ جدید"
      subtitle="شماره به‌صورت اتمی از دیتابیس گرفته می‌شود"
      footer={
        <Button size="sm" className="rounded-xl" onClick={() => void submit()} disabled={saving}>
          {saving ? "در حال ثبت…" : "ثبت نامه"}
        </Button>
      }
    >
      {localError && <ErrorNotice error={localError} onClose={() => setLocalError(null)} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="نوع نامه">
          <SelectInput value={kind} onChange={(value) => setKind(value as typeof kind)} options={kindOptions} />
        </Field>
        <Field label="تاریخ نامه (شمسی)">
          <TextInput value={letterDate} onChange={(event) => setLetterDate(event.target.value)} placeholder="۱۴۰۵/۰۳/۰۴" />
        </Field>
        <div className="sm:col-span-2">
          <Field label="موضوع">
            <TextInput value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="موضوع نامه" />
          </Field>
        </div>
        <Field label="فرستنده (متنی)">
          <TextInput value={senderName} onChange={(event) => setSenderName(event.target.value)} placeholder="نام فرستنده" />
        </Field>
        <Field label="گیرنده (متنی)">
          <TextInput value={recipientName} onChange={(event) => setRecipientName(event.target.value)} placeholder="نام گیرنده" />
        </Field>
        <Field label="گیرندهٔ داخلی (برای ارجاع و دسترسی)">
          <PersonSelect value={recipientId} onChange={setRecipientId} people={data.people} />
        </Field>
        <Field label="پروژهٔ مرتبط">
          <SelectInput
            value={projectId}
            onChange={setProjectId}
            options={[{ value: "", label: "بدون پروژه" }, ...data.projects.map((p) => ({ value: p.id, label: p.name }))]}
          />
        </Field>
        <Field label="شمارهٔ نامهٔ فرستنده">
          <TextInput value={externalNumber} onChange={(event) => setExternalNumber(event.target.value)} dir="auto" />
        </Field>
        <Field label="تاریخ نامهٔ فرستنده">
          <TextInput value={externalDate} onChange={(event) => setExternalDate(event.target.value)} placeholder="۱۴۰۵/۰۳/۰۱" />
        </Field>
        <Field label="سطح محرمانگی">
          <SelectInput
            value={confidentiality}
            onChange={(value) => setConfidentiality(value as typeof confidentiality)}
            options={confidentialityOptions}
          />
        </Field>
        <Field label="فوریت">
          <SelectInput value={urgency} onChange={(value) => setUrgency(value as typeof urgency)} options={urgencyOptions} />
        </Field>
        <Field label="مهلت پاسخ" hint="تاریخ را شمسی وارد کنید؛ نمونه: ۱۴۰۵/۰۸/۲۲">
          <FaDateInput value={dueDate} onChange={setDueDate} ariaLabel="مهلت پاسخ نامه" />
        </Field>
        <Field label="دسته‌بندی">
          <TextInput value={category} onChange={(event) => setCategory(event.target.value)} />
        </Field>
        <div className="sm:col-span-2">
          <Field label="برچسب‌ها" hint="با ویرگول جدا کنید.">
            <TextInput value={tags} onChange={(event) => setTags(event.target.value)} />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label="متن نامه">
            <TextArea rows={5} value={body} onChange={(event) => setBody(event.target.value)} />
          </Field>
        </div>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- جزئیات

function LetterDetail({
  letter,
  auth,
  data,
  nameOf,
  refresh,
  setError,
  busy,
  setBusy,
}: {
  letter: LetterRow;
  auth: PortalAuth;
  data: WorkdeskBundle;
  nameOf: (id: string | null | undefined) => string;
  refresh: () => Promise<void>;
  setError: (error: ApiError) => void;
  busy: boolean;
  setBusy: (value: boolean) => void;
}) {
  const referrals = data.referrals.filter((referral) => referral.letter_id === letter.id);
  const results = data.results.filter((result) => result.target_kind === "letter" && result.target_id === letter.id);
  const comments = data.comments.filter((comment) => comment.entity_kind === "letter" && comment.entity_id === letter.id);
  const summary = data.summaries.find((item) => item.letter_id === letter.id);
  const stats = chainStats(referrals);
  const tree = buildReferralTree(referrals);
  const blocker = letterClosureBlocker({ letter, referrals, results });

  const [referralTo, setReferralTo] = useState("");
  const [referralAction, setReferralAction] = useState<ReferralAction>("act");
  const [instruction, setInstruction] = useState("");
  const [referralDue, setReferralDue] = useState("");
  const [parentId, setParentId] = useState("");
  const [resultKind, setResultKind] = useState<ResultKind>("done");
  const [resultBody, setResultBody] = useState("");
  const [resultDate, setResultDate] = useState(TODAY);
  const [resultDoc, setResultDoc] = useState("");
  const [commentBody, setCommentBody] = useState("");
  const [summaryDraft, setSummaryDraft] = useState(summary?.body ?? "");
  const [summaryTouched, setSummaryTouched] = useState(false);
  const [editing, setEditing] = useState(false);
  const canEdit = auth.role === "admin" || letter.created_by === auth.userId;

  const canRefer = canDo(data.permissions, auth.role, "letters.refer");
  const canResult = canDo(data.permissions, auth.role, "results.create");
  const canClose = canDo(data.permissions, auth.role, "letters.close");
  const autoSummary = buildChainSummary({ letter, referrals, results, nameOf });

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

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-border bg-secondary/30 px-3 py-2">
        <p className="text-[11px] text-muted-foreground">اگر اطلاعات نامه اشتباه ثبت شده، همین‌جا اصلاح یا حذفش کنید.</p>
        {canEdit && (
          <Button
            size="sm"
            variant={editing ? "default" : "outline"}
            className="h-7 gap-1 rounded-lg text-[11px]"
            aria-expanded={editing}
            onClick={() => setEditing((value) => !value)}
          >
            <Pencil className="size-3.5" />
            {editing ? "بستن ویرایش" : "ویرایش اطلاعات"}
          </Button>
        )}
      </div>

      {editing && (
        <LetterEditForm
          letter={letter}
          busy={busy}
          onCancel={() => setEditing(false)}
          onSave={(patch) =>
            void run(async () => {
              await updateLetter(letter.id, patch);
              setEditing(false);
            }, "ویرایش نامه انجام نشد.")
          }
        />
      )}

      <div className="grid gap-2 rounded-xl border border-border/60 bg-secondary/30 p-3 sm:grid-cols-3">
        <Info label="فرستنده" value={letter.sender_name || nameOf(letter.sender_user_id)} />
        <Info label="گیرنده" value={letter.recipient || "—"} />
        <Info label="تاریخ نامه" value={letter.letter_date ? faDate(letter.letter_date) : faDate(letter.created_at)} />
        <Info label="محل ارجاع فعلی" value={referrals.filter((r) => openReferralStatuses.includes(r.status)).map((r) => nameOf(r.to_user_id)).join("، ") || "—"} />
        <Info label="مهلت پاسخ" value={faDate(letter.due_date)} />
        <Info label="محرمانگی" value={confidentialityLabels[letter.confidentiality]} />
        <Info label="فوریت" value={urgencyLabels[letter.urgency]} />
        <Info label="دسته" value={letter.category || "—"} />
        <Info label="برچسب‌ها" value={(letter.tags ?? []).join("، ") || "—"} />
      </div>

      {letter.body && (
        <div className="rounded-xl border border-border/60 bg-card/60 p-3 leading-7 whitespace-pre-wrap">{letter.body}</div>
      )}

      <section className="space-y-2">
        <h3 className="flex items-center gap-1.5 font-display text-sm font-bold">
          <GitBranch className="size-4" /> زنجیرهٔ ارجاع
        </h3>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Info label="گام‌ها" value={faNumber(stats.handoffs)} />
          <Info label="برگشت‌ها" value={faNumber(stats.returns)} />
          <Info label="ارجاع باز" value={faNumber(stats.open)} />
          <Info label="مدت چرخه" value={`${faNumber(stats.totalDays)} روز`} />
        </div>
        {tree.length === 0 ? (
          <Empty>هنوز ارجاعی ثبت نشده است.</Empty>
        ) : (
          <>
            <ChainTree nodes={tree} nameOf={nameOf} />
            <details className="rounded-xl border border-border/60 bg-card/40 p-2">
              <summary className="cursor-pointer text-[11px] font-semibold text-muted-foreground">خط زمانی</summary>
              <div className="mt-2">
                <ChainTimeline referrals={chainTimeline(referrals)} nameOf={nameOf} />
              </div>
            </details>
          </>
        )}

        {canRefer && (
          <div className="mt-2 grid gap-2 rounded-xl border border-dashed border-border p-3 sm:grid-cols-2">
            <Field label="ارجاع به">
              <PersonSelect value={referralTo} onChange={setReferralTo} people={data.people} exclude={auth.userId} />
            </Field>
            <Field label="نوع اقدام">
              <SelectInput
                value={referralAction}
                onChange={(value) => setReferralAction(value as ReferralAction)}
                options={actionOptions}
              />
            </Field>
            <Field label="ارجاع پس از (اختیاری)">
              <SelectInput
                value={parentId}
                onChange={setParentId}
                options={[
                  { value: "", label: "زنجیرهٔ جدید" },
                  ...referrals.map((referral) => ({
                    value: referral.id,
                    label: `${nameOf(referral.to_user_id)} — ${referralStatusLabels[referral.status]}`,
                  })),
                ]}
              />
            </Field>
            <Field label="مهلت">
              <FaDateInput value={referralDue} onChange={setReferralDue} ariaLabel="مهلت ارجاع" />
            </Field>
            <div className="sm:col-span-2">
              <Field label="دستور">
                <TextArea rows={2} value={instruction} onChange={(event) => setInstruction(event.target.value)} />
              </Field>
            </div>
            <div className="sm:col-span-2 flex justify-end">
              <Button
                size="sm"
                className="rounded-xl"
                disabled={!referralTo || busy}
                onClick={() =>
                  void run(async () => {
                    await createReferrals({
                      letterId: letter.id,
                      fromUserId: auth.userId,
                      toUserIds: [referralTo],
                      actionKind: referralAction,
                      instruction,
                      dueDate: referralDue || null,
                      parentReferralId: parentId || null,
                    });
                    setReferralTo("");
                    setInstruction("");
                    setReferralDue("");
                    setParentId("");
                  }, "ثبت ارجاع انجام نشد.")
                }
              >
                ثبت ارجاع
              </Button>
            </div>
          </div>
        )}

        {referrals.some((referral) => referral.to_user_id === auth.userId && referral.status === "sent") && (
          <div className="flex flex-wrap gap-2 rounded-xl border border-primary/30 bg-primary/5 p-2">
            <span className="text-[11px] font-semibold">ارجاع‌های خوانده‌نشدهٔ شما:</span>
            {referrals
              .filter((referral) => referral.to_user_id === auth.userId && referral.status === "sent")
              .map((referral) => (
                <Button
                  key={referral.id}
                  size="sm"
                  variant="outline"
                  className="h-7 rounded-lg text-[11px]"
                  disabled={busy}
                  onClick={() =>
                    void run(
                      () => updateReferral(referral.id, { status: "read", read_at: new Date().toISOString() }),
                      "ثبت خواندن ارجاع انجام نشد.",
                    )
                  }
                >
                  خواندم
                </Button>
              ))}
          </div>
        )}
      </section>

      <section className="space-y-2">
        <h3 className="font-display text-sm font-bold">نتیجه</h3>
        {results.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border px-3 py-2 text-muted-foreground">
            نتیجه‌ای ثبت نشده است؛ بستن نامه بدون نتیجه مجاز نیست.
          </p>
        ) : (
          <ul className="space-y-1.5">
            {results.map((result) => (
              <li key={result.id} className="rounded-xl border border-border/60 bg-card/60 p-2">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold">
                    {resultKindLabels[result.kind]} · {faDate(result.happened_at)}
                    {result.created_entity_label && <span className="mr-2 text-muted-foreground">← {result.created_entity_label}</span>}
                  </p>
                  {(auth.role === "admin" || result.created_by === auth.userId) && (
                    <DeleteButton
                      label="حذف نتیجه"
                      busy={busy}
                      onConfirm={() => run(() => deleteRecord("results", result.id), "حذف نتیجه انجام نشد.")}
                    />
                  )}
                </div>
                <p className="mt-1 leading-6 text-muted-foreground">{result.body}</p>
              </li>
            ))}
          </ul>
        )}

        {canResult && (
          <div className="grid gap-2 rounded-xl border border-dashed border-border p-3 sm:grid-cols-2">
            <Field label="نوع نتیجه">
              <SelectInput value={resultKind} onChange={(value) => setResultKind(value as ResultKind)} options={resultOptions} />
            </Field>
            <Field label="تاریخ واقعی">
              <FaDateInput value={resultDate} onChange={setResultDate} ariaLabel="تاریخ نتیجه" />
            </Field>
            <div className="sm:col-span-2">
              <Field label="متن نتیجه">
                <TextArea rows={2} value={resultBody} onChange={(event) => setResultBody(event.target.value)} />
              </Field>
            </div>
            <Field label="مرجع مدرک">
              <TextInput value={resultDoc} onChange={(event) => setResultDoc(event.target.value)} placeholder="شمارهٔ نامه/گزارش" />
            </Field>
            <div className="flex items-end justify-end">
              <Button
                size="sm"
                className="rounded-xl"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    await createResult({
                      targetKind: "letter",
                      targetId: letter.id,
                      kind: resultKind,
                      body: resultBody,
                      happenedAt: resultDate,
                      documentRef: resultDoc,
                    });
                    await updateLetter(letter.id, { status: "resolved" });
                    setResultBody("");
                    setResultDoc("");
                  }, "ثبت نتیجه انجام نشد.")
                }
              >
                ثبت نتیجه
              </Button>
            </div>
          </div>
        )}
      </section>

      <section className="space-y-2">
        <h3 className="font-display text-sm font-bold">خط زمانی/خلاصهٔ زنجیره</h3>
        <TextArea
          rows={7}
          value={summaryTouched ? summaryDraft : summary?.body || autoSummary}
          onChange={(event) => {
            setSummaryTouched(true);
            setSummaryDraft(event.target.value);
          }}
          aria-label="خلاصهٔ زنجیره"
        />
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            size="sm"
            variant="outline"
            className="rounded-xl"
            onClick={() => {
              setSummaryTouched(true);
              setSummaryDraft(autoSummary);
            }}
          >
            تولید خودکار
          </Button>
          <Button
            size="sm"
            className="rounded-xl"
            disabled={busy}
            onClick={() =>
              void run(
                () =>
                  saveChainSummary({
                    letterId: letter.id,
                    chainKey: letter.letter_number,
                    body: summaryTouched ? summaryDraft : summary?.body || autoSummary,
                    summaryId: summary?.id ?? null,
                  }),
                "ذخیرهٔ خلاصه انجام نشد.",
              )
            }
          >
            ذخیرهٔ خلاصه
          </Button>
          {summary && (auth.role === "admin" || summary.created_by === auth.userId) && (
            <Button
              size="sm"
              variant="ghost"
              className="rounded-xl text-destructive"
              disabled={busy}
              onClick={() =>
                void run(
                  () => deleteRecord("chain_summaries", summary.id),
                  "حذف خلاصه انجام نشد.",
                )
              }
            >
              حذف خلاصه
            </Button>
          )}
        </div>
      </section>

      <section className="space-y-2">
        <h3 className="font-display text-sm font-bold">یادداشت‌ها</h3>
        {comments.length === 0 ? (
          <Empty>یادداشتی ثبت نشده است.</Empty>
        ) : (
          <ul className="space-y-1">
            {comments.map((comment) => (
              <li key={comment.id} className="rounded-xl bg-secondary/40 px-3 py-2">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[11px] font-semibold">
                    {nameOf(comment.created_by)} · {faDateTime(comment.created_at)}
                  </p>
                  {(auth.role === "admin" || comment.created_by === auth.userId) && (
                    <DeleteButton
                      label="حذف یادداشت"
                      busy={busy}
                      onConfirm={() => run(() => deleteRecord("comments", comment.id), "حذف یادداشت انجام نشد.")}
                    />
                  )}
                </div>
                <p className="mt-1 leading-6">{comment.body}</p>
              </li>
            ))}
          </ul>
        )}
        <div className="flex gap-2">
          <TextInput value={commentBody} onChange={(event) => setCommentBody(event.target.value)} placeholder="یادداشت بنویسید…" />
          <Button
            size="sm"
            className="rounded-xl"
            disabled={busy || !commentBody.trim()}
            onClick={() =>
              void run(async () => {
                await addComment({ entityKind: "letter", entityId: letter.id, body: commentBody.trim(), mentions: [] });
                setCommentBody("");
              }, "ثبت یادداشت انجام نشد.")
            }
          >
            ثبت
          </Button>
        </div>
      </section>

      <section className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
        <Button
          size="sm"
          variant="outline"
          className="rounded-xl"
          disabled={!!blocker || !canClose || busy}
          title={blocker ?? undefined}
          onClick={() =>
            void run(
              () =>
                updateLetter(letter.id, {
                  status: "archived",
                  closed_at: new Date().toISOString(),
                  close_reason: "بستن پس از ثبت نتیجه",
                }),
              "بایگانی نامه انجام نشد.",
            )
          }
        >
          بایگانی نامه
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="rounded-xl"
          disabled={!canDo(data.permissions, auth.role, "letters.void") || busy}
          onClick={() =>
            void run(
              () =>
                updateLetter(letter.id, {
                  status: "voided",
                  voided_at: new Date().toISOString(),
                  void_reason: window.prompt("دلیل ابطال را بنویسید:") ?? "",
                }),
              "ابطال نامه انجام نشد.",
            )
          }
        >
          ابطال با دلیل
        </Button>
        {letter.status === "archived" && (
          <Button
            size="sm"
            variant="ghost"
            className="rounded-xl"
            disabled={!canClose || busy}
            onClick={() =>
              void run(
                () =>
                  updateLetter(letter.id, {
                    status: "in_progress",
                    closed_at: null,
                    close_reason: `بازگشایی: ${window.prompt("دلیل بازگشایی را بنویسید:") ?? ""}`,
                  }),
                "بازگشایی نامه انجام نشد.",
              )
            }
          >
            بازگشایی با دلیل
          </Button>
        )}
        {blocker && <span className="text-[11px] text-destructive">{blocker}</span>}
      </section>
    </div>
  );
}

function LetterEditForm({
  letter,
  busy,
  onSave,
  onCancel,
}: {
  letter: LetterRow;
  busy: boolean;
  onSave: (patch: Record<string, unknown>) => void;
  onCancel: () => void;
}) {
  const [subject, setSubject] = useState(letter.subject);
  const [body, setBody] = useState(letter.body);
  const [recipient, setRecipient] = useState(letter.recipient);
  const [letterDate, setLetterDate] = useState(letter.letter_date || "");
  const [category, setCategory] = useState(letter.category);
  const [tags, setTags] = useState((letter.tags ?? []).join("، "));
  const [dueDate, setDueDate] = useState(letter.due_date ?? "");

  return (
    <div className="grid gap-3 rounded-xl border border-primary/30 bg-primary/5 p-3 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <Field label="موضوع">
          <TextInput value={subject} onChange={(event) => setSubject(event.target.value)} />
        </Field>
      </div>
      <Field label="گیرنده (متنی)">
        <TextInput value={recipient} onChange={(event) => setRecipient(event.target.value)} />
      </Field>
      <Field label="تاریخ نامه (شمسی)">
        <TextInput value={letterDate} onChange={(event) => setLetterDate(event.target.value)} placeholder="۱۴۰۵/۰۳/۰۴" />
      </Field>
      <Field label="دسته‌بندی">
        <TextInput value={category} onChange={(event) => setCategory(event.target.value)} />
      </Field>
      <Field label="مهلت پاسخ" hint="شمسی؛ نمونه ۱۴۰۵/۰۸/۲۲">
        <FaDateInput value={dueDate} onChange={setDueDate} ariaLabel="مهلت پاسخ نامه" />
      </Field>
      <div className="sm:col-span-2">
        <Field label="برچسب‌ها" hint="با ویرگول جدا کنید.">
          <TextInput value={tags} onChange={(event) => setTags(event.target.value)} />
        </Field>
      </div>
      <div className="sm:col-span-2">
        <Field label="متن نامه">
          <TextArea rows={5} value={body} onChange={(event) => setBody(event.target.value)} />
        </Field>
      </div>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button size="sm" variant="ghost" className="rounded-xl" disabled={busy} onClick={onCancel}>
          انصراف
        </Button>
        <Button
          size="sm"
          className="gap-1.5 rounded-xl"
          disabled={busy || !subject.trim()}
          onClick={() =>
            onSave({
              subject: subject.trim(),
              body,
              recipient,
              letter_date: letterDate,
              category,
              tags: tags
                .split(/[,،]/)
                .map((tag) => tag.trim())
                .filter(Boolean),
              due_date: dueDate || null,
            })
          }
        >
          <Save className="size-3.5" /> ذخیرهٔ تغییرات
        </Button>
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] font-semibold text-muted-foreground">{label}</p>
      <p className="mt-0.5 truncate text-xs font-semibold">{value}</p>
    </div>
  );
}

// ---------------------------------------------------------------- برگ سیر

function RouteSheet({
  letter,
  data,
  nameOf,
  onClose,
}: {
  letter: LetterRow;
  data: WorkdeskBundle;
  nameOf: (id: string | null | undefined) => string;
  onClose: () => void;
}) {
  const referrals = chainTimeline(data.referrals.filter((referral) => referral.letter_id === letter.id));
  const results: ResultRow[] = data.results.filter(
    (result) => result.target_kind === "letter" && result.target_id === letter.id,
  );
  return (
    <Modal
      open
      wide
      printable
      onClose={onClose}
      title="برگ سیر"
      subtitle="نسخهٔ چاپی مسیر نامه"
      footer={
        <Button size="sm" className="rounded-xl" onClick={() => window.print()}>
          چاپ
        </Button>
      }
    >
      <div className="space-y-3 text-xs" dir="rtl">
        <div className="text-center">
          <p className="font-display text-lg font-extrabold">شرکت کیان کشت یاران توس</p>
          <p className="text-sm font-bold">برگ سیر نامه</p>
        </div>
        <div className="grid grid-cols-2 gap-2 border-y border-border py-2">
          <p>شماره: {letter.letter_number}</p>
          <p>تاریخ: {faDate(letter.letter_date || letter.created_at)}</p>
          <p>موضوع: {letter.subject}</p>
          <p>وضعیت: {letterStatusLabels[letter.status as LetterStatus]}</p>
          <p>فرستنده: {letter.sender_name || nameOf(letter.sender_user_id)}</p>
          <p>گیرنده: {letter.recipient || "—"}</p>
        </div>
        <table className="w-full text-right text-[11px]">
          <thead>
            <tr className="border-b border-border text-muted-foreground">
              <th className="py-1">از</th>
              <th className="py-1">به</th>
              <th className="py-1">اقدام</th>
              <th className="py-1">ارسال</th>
              <th className="py-1">خواندن</th>
              <th className="py-1">پایان</th>
              <th className="py-1">وضعیت</th>
            </tr>
          </thead>
          <tbody>
            {referrals.map((referral) => (
              <tr key={referral.id} className="border-b border-border/50">
                <td className="py-1">{nameOf(referral.from_user_id)}</td>
                <td className="py-1">{nameOf(referral.to_user_id)}</td>
                <td className="py-1">{referralActionLabels[referral.action_kind]}</td>
                <td className="py-1">{faDate(referral.sent_at)}</td>
                <td className="py-1">{faDate(referral.read_at)}</td>
                <td className="py-1">{faDate(referral.completed_at)}</td>
                <td className="py-1">{referralStatusLabels[referral.status]}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="border-t border-border pt-2">
          <p className="font-bold">نتیجهٔ نهایی:</p>
          {results.length === 0 ? (
            <p>ثبت نشده است.</p>
          ) : (
            results.map((result) => (
              <p key={result.id}>
                {resultKindLabels[result.kind]} — {faDate(result.happened_at)} — {result.body}
              </p>
            ))
          )}
        </div>
        <div className="grid grid-cols-3 gap-6 pt-8 text-center text-[11px]">
          {[0, 1, 2].map((index) => (
            <div key={index}>
              <p className="border-t border-border pt-1">امضای تأییدکننده</p>
            </div>
          ))}
        </div>
      </div>
    </Modal>
  );
}
