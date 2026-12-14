import type { SupabaseClient } from "@/integrations/store/compat";
import { supabase } from "@/integrations/store/client";
import { persianYear } from "@/lib/workdesk";

/**
 * لایهٔ دادهٔ میز کار. کلاینت تایپ‌شدهٔ پروژه فقط جدول‌های قدیمی را می‌شناسد،
 * بنابراین همین‌جا به کلاینت بدون تایپ تبدیل می‌شود تا جدول‌های جدید بدون
 * دست‌زدن به فایل تولیدشدهٔ types.ts قابل استفاده باشند.
 */
export const wd = supabase as unknown as SupabaseClient;

export const technicalError = (error: unknown): string => {
  if (!error) return "";
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  if (typeof error === "object") {
    const record = error as { message?: string; details?: string; hint?: string; code?: string };
    return [record.code, record.message, record.details, record.hint].filter(Boolean).join(" | ");
  }
  return String(error);
};

const missingSchema = (message: string) =>
  /does not exist|schema cache|Could not find the table|column .* does not exist/i.test(message);

export function friendlyError(error: unknown, fallback: string): string {
  const technical = technicalError(error);
  if (!technical) return fallback;
  if (missingSchema(technical))
    return "بخشی از ساختار میز کار در دیتابیس پیدا نشد؛ صفحه را تازه کنید و اگر تکرار شد به مدیر سامانه خبر دهید.";
  if (/row-level security|permission denied|new row violates/i.test(technical))
    return "دسترسی شما به این عملیات کافی نیست یا این رکورد برای شما مجاز نیست.";
  if (/duplicate key/i.test(technical)) return "این مورد قبلاً ثبت شده است.";
  if (/ارجاع به خود|حلقه‌ای|غیرفعال/i.test(technical)) return technical;
  if (/Failed to fetch|NetworkError|Load failed/i.test(technical))
    return "ارتباط با سرور برقرار نشد؛ اتصال اینترنت را بررسی کنید.";
  return fallback;
}

export type ApiError = { message: string; technical: string } | null;

const toApiError = (error: unknown, fallback: string): ApiError =>
  error ? { message: friendlyError(error, fallback), technical: technicalError(error) } : null;

/** شمارهٔ اتمی نامه از تابع دیتابیس */
export async function allocateLetterNumber(kind: "incoming" | "outgoing" | "internal") {
  const { data, error } = await wd.rpc("allocate_letter_number", {
    p_year: persianYear(),
    p_kind: kind,
  });
  if (error) throw error;
  return String(data ?? "");
}

export type LetterDraft = {
  letter_kind: "incoming" | "outgoing" | "internal";
  subject: string;
  body: string;
  letter_date: string;
  recipient: string;
  recipient_ids: string[];
  sender_name: string;
  external_number: string;
  external_date: string;
  confidentiality: "normal" | "confidential" | "secret";
  urgency: "normal" | "urgent" | "immediate";
  due_date: string | null;
  category: string;
  tags: string[];
  project_id: string | null;
  signer_name: string;
  signer_title: string;
  reference_letter_id: string | null;
};

export async function createLetter(draft: LetterDraft, userId: string) {
  const letterNumber = await allocateLetterNumber(draft.letter_kind);
  const { data, error } = await wd
    .from("official_letters")
    .insert({
      letter_number: letterNumber,
      letter_date: draft.letter_date,
      recipient: draft.recipient,
      subject: draft.subject,
      body: draft.body,
      attachments: "",
      signer_name: draft.signer_name,
      signer_title: draft.signer_title,
      project_id: draft.project_id,
      letter_kind: draft.letter_kind,
      confidentiality: draft.confidentiality,
      urgency: draft.urgency,
      status: "registered",
      sender_user_id: draft.letter_kind === "incoming" ? null : userId,
      sender_name: draft.sender_name,
      external_number: draft.external_number,
      external_date: draft.external_date,
      due_date: draft.due_date,
      category: draft.category,
      tags: draft.tags,
      reference_letter_id: draft.reference_letter_id,
    })
    .select("*")
    .single();
  if (error) throw error;
  if (draft.recipient_ids.length) {
    const { error: recipientError } = await wd.from("letter_recipients").insert(
      draft.recipient_ids.map((id) => ({ letter_id: data.id, user_id: id, kind: "to" })),
    );
    if (recipientError) throw recipientError;
  }
  return data;
}

export async function updateLetter(id: string, patch: Record<string, unknown>) {
  const { error } = await wd.from("official_letters").update(patch).eq("id", id);
  if (error) throw error;
}

export type ReferralDraft = {
  letterId?: string | null;
  taskId?: string | null;
  fromUserId: string;
  toUserIds: string[];
  actionKind: "act" | "inform" | "opinion" | "approve" | "follow";
  instruction: string;
  dueDate: string | null;
  completionMode?: "all" | "any";
  parentReferralId?: string | null;
};

export async function createReferrals(draft: ReferralDraft) {
  const targets = await Promise.all(
    draft.toUserIds.map(async (requested) => {
      const { data } = await wd.rpc("workdesk_effective_assignee", { p_user: requested });
      const effective = (data as string | null) ?? requested;
      return { requested, effective };
    }),
  );
  const parallelGroup = targets.length > 1 ? crypto.randomUUID() : null;
  const rows = targets.map(({ requested, effective }) => ({
    letter_id: draft.letterId ?? null,
    task_id: draft.taskId ?? null,
    from_user_id: draft.fromUserId,
    to_user_id: effective,
    action_kind: draft.actionKind,
    instruction: draft.instruction,
    due_date: draft.dueDate,
    completion_mode: draft.completionMode ?? "all",
    parallel_group: parallelGroup,
    parent_referral_id: draft.parentReferralId ?? null,
    to_behalf_of: effective === requested ? null : requested,
  }));
  const { error } = await wd.from("referrals").insert(rows);
  if (error) throw error;
  return rows.length;
}

export async function updateReferral(id: string, patch: Record<string, unknown>) {
  const { error } = await wd.from("referrals").update(patch).eq("id", id);
  if (error) throw error;
}

export type { TaskAttachment } from "@/lib/workdesk";
import type { TaskAttachment } from "@/lib/workdesk";

export type TaskDraft = {
  id?: string;
  title: string;
  description: string;
  attachments?: TaskAttachment[];
  assignee_id: string;
  priority: string;
  due_date: string | null;
  project_id: string | null;
  status?: string;
  progress?: number;
  recurrence?: string;
  source_kind?: string;
  source_id?: string | null;
  parent_task_id?: string | null;
};

export async function createTask(draft: TaskDraft) {
  const { data, error } = await wd
    .from("desk_tasks")
    .insert({
      ...(draft.id ? { id: draft.id } : {}),
      title: draft.title,
      description: draft.description,
      attachments: draft.attachments ?? [],
      assignee_id: draft.assignee_id,
      priority: draft.priority,
      due_date: draft.due_date,
      project_id: draft.project_id,
      status: draft.status ?? "open",
      progress: draft.progress ?? 0,
      recurrence: draft.recurrence ?? "none",
      source_kind: draft.source_kind ?? "manual",
      source_id: draft.source_id ?? null,
      parent_task_id: draft.parent_task_id ?? null,
      checklist: { attachments: draft.attachments ?? [] },
    })
    .select("id")
    .single();
  if (error) throw error;
  return data;
}

export async function updateTask(id: string, patch: Record<string, unknown>) {
  const { error } = await wd.from("desk_tasks").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) throw error;
}

export async function createResult(input: {
  targetKind: "letter" | "task" | "referral" | "chain";
  targetId: string;
  kind: string;
  body: string;
  happenedAt: string;
  documentRef: string;
  createdEntityKind?: string | null;
  createdEntityId?: string | null;
  createdEntityLabel?: string;
}) {
  const { data, error } = await wd
    .from("results")
    .insert({
      target_kind: input.targetKind,
      target_id: input.targetId,
      kind: input.kind,
      body: input.body,
      happened_at: input.happenedAt,
      document_ref: input.documentRef,
      created_entity_kind: input.createdEntityKind ?? null,
      created_entity_id: input.createdEntityId ?? null,
      created_entity_label: input.createdEntityLabel ?? "",
    })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function createFollowUp(input: {
  targetKind: string;
  targetId: string | null;
  title: string;
  ownerId: string;
  nextDate: string | null;
  method: string;
  notes: string;
}) {
  const { data, error } = await wd
    .from("follow_ups")
    .insert({
      target_kind: input.targetKind,
      target_id: input.targetId,
      title: input.title,
      owner_id: input.ownerId,
      next_date: input.nextDate,
      method: input.method,
      notes: input.notes,
    })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function logFollowUp(input: {
  followUpId: string;
  happenedAt: string;
  contact: string;
  summary: string;
  outcome: string;
  nextDate: string | null;
  attempts: number;
}) {
  const { error } = await wd.from("follow_up_logs").insert({
    follow_up_id: input.followUpId,
    happened_at: input.happenedAt,
    contact: input.contact,
    summary: input.summary,
    outcome: input.outcome,
    next_date: input.nextDate,
  });
  if (error) throw error;
  const { error: updateError } = await wd
    .from("follow_ups")
    .update({
      next_date: input.nextDate,
      attempts: input.attempts,
      status: input.nextDate ? "open" : "done",
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.followUpId);
  if (updateError) throw updateError;
}

export async function addComment(input: {
  entityKind: "letter" | "task" | "referral" | "result";
  entityId: string;
  body: string;
  mentions: string[];
}) {
  const { error } = await wd.from("comments").insert({
    entity_kind: input.entityKind,
    entity_id: input.entityId,
    body: input.body,
    mentions: input.mentions,
  });
  if (error) throw error;
}

export async function saveChainSummary(input: {
  letterId?: string | null;
  taskId?: string | null;
  chainKey: string;
  body: string;
  summaryId?: string | null;
}) {
  if (input.summaryId) {
    const { error } = await wd
      .from("chain_summaries")
      .update({ body: input.body, auto_generated: false, updated_at: new Date().toISOString() })
      .eq("id", input.summaryId);
    if (error) throw error;
    return;
  }
  const { error } = await wd.from("chain_summaries").insert({
    letter_id: input.letterId ?? null,
    task_id: input.taskId ?? null,
    chain_key: input.chainKey,
    body: input.body,
    auto_generated: false,
  });
  if (error) throw error;
}

export async function markNotificationsRead(ids: string[]) {
  if (!ids.length) return;
  const { error } = await wd
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .in("id", ids);
  if (error) throw error;
}

export async function savePermission(role: string, action: string, allowed: boolean) {
  const { error } = await wd.from("workdesk_permissions").upsert(
    { role, action, allowed, updated_at: new Date().toISOString(), updated_by: null },
    { onConflict: "role,action" },
  );
  if (error) throw error;
}

export async function saveSubstitute(input: {
  userId: string;
  substituteId: string;
  startDate: string;
  endDate: string;
  reason: string;
}) {
  const { error } = await wd.from("user_substitutes").insert({
    user_id: input.userId,
    substitute_id: input.substituteId,
    start_date: input.startDate,
    end_date: input.endDate,
    reason: input.reason,
  });
  if (error) throw error;
}

export async function deleteSubstitute(id: string) {
  const { error } = await wd.from("user_substitutes").delete().eq("id", id);
  if (error) throw error;
}

export async function saveOrgUnit(input: { name: string; parentId: string | null }) {
  const { error } = await wd.from("org_units").insert({ name: input.name, parent_id: input.parentId });
  if (error) throw error;
}

export async function saveProfileOrg(input: {
  userId: string;
  position: string;
  orgUnitId: string | null;
  managerId: string | null;
}) {
  const { error } = await wd
    .from("profiles")
    .update({ position: input.position, org_unit_id: input.orgUnitId, manager_id: input.managerId })
    .eq("user_id", input.userId);
  if (error) throw error;
}

/** جدول‌هایی که از میز کار قابل حذف‌اند؛ سیاست‌های مهاجرت 0015 اجازهٔ حذف را می‌دهند. */
export type WorkdeskTable =
  | "official_letters"
  | "referrals"
  | "desk_tasks"
  | "results"
  | "follow_ups"
  | "follow_up_logs"
  | "comments"
  | "chain_summaries";

/** حذف یک رکورد میز کار (نامه، ارجاع، کار، نتیجه، پیگیری، یادداشت، خلاصه) */
export async function deleteRecord(table: WorkdeskTable, id: string) {
  const { error } = await wd.from(table).delete().eq("id", id);
  if (error) throw error;
}

export async function updateFollowUp(id: string, patch: Record<string, unknown>) {
  const { error } = await wd
    .from("follow_ups")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

export async function updateResult(id: string, patch: Record<string, unknown>) {
  const { error } = await wd.from("results").update(patch).eq("id", id);
  if (error) throw error;
}

export async function updateComment(id: string, patch: Record<string, unknown>) {
  const { error } = await wd.from("comments").update(patch).eq("id", id);
  if (error) throw error;
}

export { toApiError };
