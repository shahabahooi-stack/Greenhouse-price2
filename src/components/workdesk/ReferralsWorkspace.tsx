import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import type { PortalAuth } from "@/components/portal/auth-context";
import { canManageRecord } from "@/integrations/supabase/roles";
import {
  canDo,
  chainStats,
  faDate,
  faDateTime,
  faNumber,
  isPast,
  openReferralStatuses,
  referralActionLabels,
  referralActions,
  referralStatusLabels,
  referralStatusTone,
  resultKindLabels,
  resultKinds,
  type ReferralRow,
  type ReferralStatus,
  type ResultKind,
} from "@/lib/workdesk";
import { createReferrals, createResult, deleteRecord, toApiError, updateReferral, type ApiError } from "./api";
import type { WorkdeskBundle } from "./WorkDeskCenter";
import { Chip, DeleteButton, Empty, ErrorNotice, Field, Modal, Panel, SelectInput, TextArea, TextInput, TODAY } from "./ui";

type Props = {
  auth: PortalAuth;
  data: WorkdeskBundle;
  nameOf: (id: string | null | undefined) => string;
  refresh: () => Promise<void>;
  setError: (error: ApiError) => void;
};

type Box = "inbox" | "sent" | "all";

export function ReferralsWorkspace({ auth, data, nameOf, refresh, setError }: Props) {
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
  const [box, setBox] = useState<Box>("inbox");
  const [statusFilter, setStatusFilter] = useState("");
  const [actionRef, setActionRef] = useState<ReferralRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<ApiError>(null);

  const letters = data.letters;
  const letterLabel = (letterId: string | null) => {
    const letter = letters.find((item) => item.id === letterId);
    return letter ? `${letter.letter_number} — ${letter.subject}` : "کار";
  };

  const referrals = useMemo(() => {
    return data.referrals.filter((referral) => {
      const isInbox = referral.to_user_id === auth.userId || referral.to_behalf_of === auth.userId;
      const isSent = referral.from_user_id === auth.userId;
      if (box === "inbox" && !isInbox) return false;
      if (box === "sent" && !isSent) return false;
      if (statusFilter && referral.status !== statusFilter) return false;
      return true;
    });
  }, [auth.userId, box, data.referrals, statusFilter]);

  const run = async (work: () => Promise<void>, fallback: string) => {
    setBusy(true);
    setLocalError(null);
    try {
      await work();
      await refresh();
      setActionRef(null);
    } catch (cause) {
      const error = toApiError(cause, fallback);
      setLocalError(error);
      setError(error);
    } finally {
      setBusy(false);
    }
  };

  const act = (referral: ReferralRow, status: ReferralStatus, extra: Record<string, unknown> = {}) => {
    if (!canEditRecords) return;
    return run(() => updateReferral(referral.id, { status, ...extra }), "تغییر وضعیت ارجاع انجام نشد.");
  };

  const returnReferral = (referral: ReferralRow) => {
    if (!canEditRecords) return;
    const reason = window.prompt("دلیل برگشت را بنویسید:");
    if (reason === null) return;
    void run(async () => {
      await updateReferral(referral.id, {
        status: "returned",
        returned_at: new Date().toISOString(),
        return_reason: reason,
      });
      await createReferrals({
        letterId: referral.letter_id,
        taskId: referral.task_id,
        fromUserId: auth.userId,
        toUserIds: [referral.from_user_id],
        actionKind: "act",
        instruction: `برگشت: ${reason}`,
        dueDate: null,
        parentReferralId: referral.parent_referral_id,
      });
    }, "برگشت ارجاع انجام نشد.");
  };

  return (
    <div className="space-y-4">
      <Panel
        title="ارجاع‌ها"
        subtitle="کارتابل دریافتی، ارسالی و زنجیرهٔ انتقال"
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ["inbox", "دریافتی من"],
                ["sent", "ارسالی من"],
                ["all", "همه"],
              ] as const
            ).map(([value, label]) => (
              <Button
                key={value}
                size="sm"
                variant={box === value ? "default" : "outline"}
                className="rounded-xl"
                aria-pressed={box === value}
                onClick={() => setBox(value)}
              >
                {label}
              </Button>
            ))}
            <SelectInput
              value={statusFilter}
              onChange={setStatusFilter}
              className="h-8 w-36 text-[11px]"
              options={[
                { value: "", label: "همهٔ وضعیت‌ها" },
                ...Object.entries(referralStatusLabels).map(([value, label]) => ({ value, label })),
              ]}
            />
          </div>
        }
      >
        {localError && <ErrorNotice error={localError} onClose={() => setLocalError(null)} />}
        {referrals.length === 0 ? (
          <Empty>ارجاعی در این کارتابل نیست.</Empty>
        ) : (
          <ul className="max-h-[65vh] space-y-2 overflow-y-auto">
            {referrals.map((referral) => {
              const late = isPast(referral.due_date) && openReferralStatuses.includes(referral.status);
              const isMine = referral.to_user_id === auth.userId || referral.to_behalf_of === auth.userId;
              const isSender = referral.from_user_id === auth.userId;
              return (
                <li
                  key={referral.id}
                  className={`rounded-2xl border p-3 text-xs ${
                    late ? "border-destructive/40 bg-destructive/5" : "border-border/60 bg-card/70"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold">{letterLabel(referral.letter_id)}</p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Chip className={referralStatusTone[referral.status]}>{referralStatusLabels[referral.status]}</Chip>
                      <Chip>{referralActionLabels[referral.action_kind]}</Chip>
                      <Chip>سطح {faNumber(referral.chain_level)}</Chip>
                      <Chip className={late ? "bg-destructive/12 text-destructive" : undefined}>
                        {late ? `تأخیر · ${faDate(referral.due_date)}` : faDate(referral.due_date)}
                      </Chip>
                    </div>
                  </div>
                  <p className="mt-1.5 text-muted-foreground">
                    از {nameOf(referral.from_user_id)} به {nameOf(referral.to_user_id)}
                    {referral.to_behalf_of && ` (به‌جای ${nameOf(referral.to_behalf_of)})`} · {faDateTime(referral.sent_at)}
                  </p>
                  {referral.instruction && <p className="mt-1 leading-6">{referral.instruction}</p>}
                  {referral.return_reason && <p className="mt-1 text-orange-700 dark:text-orange-300">علت برگشت: {referral.return_reason}</p>}
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {isMine && referral.status === "sent" && (
                      <Button size="sm" variant="outline" className="h-7 rounded-lg text-[11px]" disabled={busy || !canEditRecords}
                        onClick={() => void act(referral, "read", { read_at: new Date().toISOString() })}>
                        خواندم
                      </Button>
                    )}
                    {isMine && ["sent", "read"].includes(referral.status) && (
                      <Button size="sm" variant="outline" className="h-7 rounded-lg text-[11px]" disabled={busy || !canEditRecords}
                        onClick={() => void act(referral, "in_progress", { started_at: new Date().toISOString() })}>
                        شروع اقدام
                      </Button>
                    )}
                    {isMine && ["read", "in_progress"].includes(referral.status) && (
                      <>
                        <Button size="sm" className="h-7 rounded-lg text-[11px]" disabled={busy || !canEditRecords} onClick={() => setActionRef(referral)}>
                          انجام شد + نتیجه
                        </Button>
                        <Button size="sm" variant="outline" className="h-7 rounded-lg text-[11px]" disabled={busy || !canEditRecords}
                          onClick={() => returnReferral(referral)}>
                          برگشت با دلیل
                        </Button>
                      </>
                    )}
                    {isSender && referral.status === "sent" && (
                      <Button size="sm" variant="ghost" className="h-7 rounded-lg text-[11px]" disabled={busy || !canEditRecords}
                        onClick={() => void act(referral, "reclaimed")}>
                        استرداد
                      </Button>
                    )}
                    {isSender && openReferralStatuses.includes(referral.status) && (
                      <Button size="sm" variant="ghost" className="h-7 rounded-lg text-[11px] text-destructive" disabled={busy || !canEditRecords}
                        onClick={() => void act(referral, "cancelled")}>
                        لغو
                      </Button>
                    )}
                    {canDeleteRecords && (
                      <DeleteButton
                        label="حذف ارجاع"
                        busy={busy}
                        onConfirm={() => run(() => deleteRecord("referrals", referral.id), "حذف ارجاع انجام نشد.")}
                      />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      {actionRef && (
        <ResultModal
          referral={actionRef}
          onClose={() => setActionRef(null)}
          busy={busy}
          onSubmit={(kind, body) =>
            void run(async () => {
              await createResult({
                targetKind: "referral",
                targetId: actionRef.id,
                kind,
                body,
                happenedAt: TODAY,
                documentRef: "",
              });
              await updateReferral(actionRef.id, { status: "done", completed_at: new Date().toISOString() });
            }, "ثبت نتیجهٔ ارجاع انجام نشد.")
          }
        />
      )}

      {box !== "inbox" && (
        <Panel title="خلاصهٔ چرخه" subtitle="بر اساس ارجاع‌های نمایش‌داده‌شده">
          <div className="grid gap-2 sm:grid-cols-4 text-xs">
            <Stat label="تعداد ارجاع" value={faNumber(chainStats(referrals).handoffs)} />
            <Stat label="ارجاع باز" value={faNumber(chainStats(referrals).open)} />
            <Stat label="برگشت" value={faNumber(chainStats(referrals).returns)} />
            <Stat label="میانگین مدت چرخه" value={`${faNumber(chainStats(referrals).totalDays)} روز`} />
          </div>
        </Panel>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border/60 bg-card/60 p-3">
      <p className="text-[10px] text-muted-foreground">{label}</p>
      <p className="mt-1 font-display text-lg font-extrabold tabular-nums">{value}</p>
    </div>
  );
}

function ResultModal({
  referral,
  onClose,
  onSubmit,
  busy,
}: {
  referral: ReferralRow;
  onClose: () => void;
  onSubmit: (kind: ResultKind, body: string) => void;
  busy: boolean;
}) {
  const [kind, setKind] = useState<ResultKind>("done");
  const [body, setBody] = useState("");
  const [error, setError] = useState<ApiError>(null);
  const canResult = true;
  return (
    <Modal
      open
      onClose={onClose}
      title="ثبت نتیجه و پایان اقدام"
      subtitle={`ارجاع سطح ${faNumber(referral.chain_level)}`}
      footer={
        <Button
          size="sm"
          className="rounded-xl"
          disabled={busy || !canResult}
          onClick={() => {
            if (!body.trim()) {
              setError({ message: "متن نتیجه الزامی است.", technical: "" });
              return;
            }
            onSubmit(kind, body.trim());
          }}
        >
          ثبت نتیجه
        </Button>
      }
    >
      {error && <ErrorNotice error={error} onClose={() => setError(null)} />}
      <div className="space-y-3 text-xs">
        <Field label="نوع نتیجه">
          <SelectInput
            value={kind}
            onChange={(value) => setKind(value as ResultKind)}
            options={resultKinds.map((item) => ({ value: item, label: resultKindLabels[item] }))}
          />
        </Field>
        <Field label="متن نتیجه">
          <TextArea rows={4} value={body} onChange={(event) => setBody(event.target.value)} />
        </Field>
        {referral.instruction && (
          <p className="rounded-xl bg-secondary/40 px-3 py-2 text-muted-foreground">دستور: {referral.instruction}</p>
        )}
      </div>
    </Modal>
  );
}
