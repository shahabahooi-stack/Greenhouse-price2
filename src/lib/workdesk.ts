import type { AppRole } from "@/integrations/supabase/roles";
import { parsePersianDate } from "@/lib/erp-operations";

/** مجموعهٔ ثابت‌ها و منطق خالص میز کار: برچسب‌ها، تاریخ شمسی، زنجیرهٔ ارجاع و خلاصه. */

export const letterKinds = ["incoming", "outgoing", "internal"] as const;
export type LetterKind = (typeof letterKinds)[number];
export const letterKindLabels: Record<LetterKind, string> = {
  incoming: "وارده",
  outgoing: "صادره",
  internal: "داخلی",
};

export const confidentialityLevels = ["normal", "confidential", "secret"] as const;
export type Confidentiality = (typeof confidentialityLevels)[number];
export const confidentialityLabels: Record<Confidentiality, string> = {
  normal: "عادی",
  confidential: "محرمانه",
  secret: "خیلی محرمانه",
};

export const urgencyLevels = ["normal", "urgent", "immediate"] as const;
export type Urgency = (typeof urgencyLevels)[number];
export const urgencyLabels: Record<Urgency, string> = {
  normal: "عادی",
  urgent: "فوری",
  immediate: "آنی",
};

export const letterStatuses = [
  "draft",
  "registered",
  "in_progress",
  "resolved",
  "archived",
  "voided",
] as const;
export type LetterStatus = (typeof letterStatuses)[number];
export const letterStatusLabels: Record<LetterStatus, string> = {
  draft: "پیش‌نویس",
  registered: "ثبت‌شده",
  in_progress: "در جریان ارجاع",
  resolved: "نتیجه‌گرفته‌شده",
  archived: "بایگانی",
  voided: "ابطال‌شده",
};
export const letterStatusTone: Record<LetterStatus, string> = {
  draft: "bg-muted text-muted-foreground",
  registered: "bg-sky-500/12 text-sky-700 dark:text-sky-300",
  in_progress: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  resolved: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  archived: "bg-slate-500/12 text-slate-700 dark:text-slate-300",
  voided: "bg-destructive/12 text-destructive",
};

export const referralStatuses = [
  "sent",
  "read",
  "in_progress",
  "done",
  "returned",
  "reclaimed",
  "cancelled",
] as const;
export type ReferralStatus = (typeof referralStatuses)[number];
export const referralStatusLabels: Record<ReferralStatus, string> = {
  sent: "ارسال‌شده",
  read: "خوانده‌شده",
  in_progress: "در حال اقدام",
  done: "انجام‌شده",
  returned: "برگشت‌خورده",
  reclaimed: "استردادشده",
  cancelled: "لغوشده",
};
export const referralStatusTone: Record<ReferralStatus, string> = {
  sent: "bg-sky-500/12 text-sky-700 dark:text-sky-300",
  read: "bg-indigo-500/12 text-indigo-700 dark:text-indigo-300",
  in_progress: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  done: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  returned: "bg-orange-500/15 text-orange-700 dark:text-orange-300",
  reclaimed: "bg-muted text-muted-foreground",
  cancelled: "bg-destructive/12 text-destructive",
};

export const openReferralStatuses: readonly ReferralStatus[] = ["sent", "read", "in_progress", "returned"];

export const referralActions = ["act", "inform", "opinion", "approve", "follow"] as const;
export type ReferralAction = (typeof referralActions)[number];
export const referralActionLabels: Record<ReferralAction, string> = {
  act: "اقدام",
  inform: "اطلاع",
  opinion: "اظهارنظر",
  approve: "تأیید",
  follow: "پیگیری",
};

export const resultKinds = [
  "done",
  "rejected",
  "cancelled",
  "need_info",
  "new_task",
  "purchase",
  "payment",
  "receipt",
  "contract",
] as const;
export type ResultKind = (typeof resultKinds)[number];
export const resultKindLabels: Record<ResultKind, string> = {
  done: "انجام شد",
  rejected: "رد شد",
  cancelled: "منتفی شد",
  need_info: "نیاز به اطلاعات بیشتر",
  new_task: "منجر به کار جدید",
  purchase: "منجر به خرید",
  payment: "منجر به پرداخت",
  receipt: "منجر به دریافت",
  contract: "منجر به قرارداد",
};

export const taskStatuses = ["open", "in_progress", "blocked", "done", "cancelled"] as const;
export type TaskStatus = (typeof taskStatuses)[number];
export const taskStatusLabels: Record<TaskStatus, string> = {
  open: "باز",
  in_progress: "در حال انجام",
  blocked: "متوقف",
  done: "انجام‌شده",
  cancelled: "لغوشده",
};

export const taskPriorities = ["low", "normal", "high", "critical"] as const;
export const taskPriorityLabels: Record<string, string> = {
  low: "کم",
  normal: "عادی",
  high: "زیاد",
  critical: "بحرانی",
};

export const followTargets = [
  "letter",
  "task",
  "referral",
  "project",
  "proforma",
  "cheque",
  "purchase",
  "supplier_price",
  "other",
] as const;
export type FollowTarget = (typeof followTargets)[number];
export const followTargetLabels: Record<FollowTarget, string> = {
  letter: "نامه",
  task: "کار",
  referral: "ارجاع",
  project: "پروژه",
  proforma: "پیش‌فاکتور",
  cheque: "چک / پرداخت",
  purchase: "خرید",
  supplier_price: "قیمت تأمین‌کننده",
  other: "سایر",
};

export const followMethods = ["phone", "in_person", "message"] as const;
export type FollowMethod = (typeof followMethods)[number];
export const followMethodLabels: Record<FollowMethod, string> = {
  phone: "تلفنی",
  in_person: "حضوری",
  message: "پیام",
};

export type WorkdeskAction =
  | "letters.create"
  | "letters.refer"
  | "results.create"
  | "letters.confidential.read"
  | "reports.view_all"
  | "letters.void"
  | "letters.close"
  | "tasks.manage";

export const workdeskActionLabels: Record<WorkdeskAction, string> = {
  "letters.create": "ثبت نامه",
  "letters.refer": "ارجاع دادن",
  "results.create": "ثبت نتیجه",
  "letters.confidential.read": "دیدن نامهٔ محرمانه",
  "reports.view_all": "گزارش کل",
  "letters.void": "ابطال نامه",
  "letters.close": "بستن پرونده",
  "tasks.manage": "ساخت و ویرایش کار",
};

export type WorkdeskPermissions = Partial<Record<WorkdeskAction, boolean>>;

export function canDo(
  permissions: WorkdeskPermissions | null | undefined,
  role: AppRole | string,
  action: WorkdeskAction,
): boolean {
  if (role === "admin") return true;
  if (role === "viewer") return false;
  return permissions?.[action] === true;
}

// ---------------------------------------------------------------- تاریخ/عدد

const englishDigits = (value: string) =>
  value.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g, (d) =>
    String("٠١٢٣٤٥٦٧٨٩".indexOf(d)),
  );

export const faNumber = (value: number | null | undefined, decimals = 0) =>
  value === null || value === undefined || !Number.isFinite(value)
    ? "—"
    : new Intl.NumberFormat("fa-IR", { maximumFractionDigits: decimals }).format(value);

const toDate = (value: string | Date | null | undefined): Date | null => {
  if (!value) return null;
  const isoValue =
    value instanceof Date || /^\d{4}-\d{2}-\d{2}/.test(value)
      ? value
      : (parsePersianDate(value) ?? value);
  const date =
    isoValue instanceof Date
      ? isoValue
      : new Date(
          /^\d{4}-\d{2}-\d{2}$/.test(isoValue) ? `${isoValue}T00:00:00` : isoValue,
        );
  return Number.isNaN(date.getTime()) ? null : date;
};

/** تاریخ شمسی کوتاه، مثل ۱۴۰۵/۰۳/۰۴ */
export const faDate = (value: string | Date | null | undefined) => {
  const date = toDate(value);
  if (!date) return "—";
  return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
};

export const faDateTime = (value: string | Date | null | undefined) => {
  const date = toDate(value);
  if (!date) return "—";
  return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

/** امروز به وقت تهران، به شکل YYYY-MM-DD برای مقایسه با ستون‌های date */
export const tehranToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tehran" }).format(new Date());

export const persianYear = () =>
  Number(englishDigits(new Intl.DateTimeFormat("fa-IR-u-ca-persian", { year: "numeric" }).format(new Date())));

export const isPast = (value: string | null | undefined) => !!value && value.slice(0, 10) < tehranToday();

export const dayDiff = (from: string, to: string) => {
  const a = toDate(from);
  const b = toDate(to);
  if (!a || !b) return 0;
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
};

/** تعداد روز ماندگاری یک ارجاع (تا بسته‌شدن یا امروز) */
export const referralDwellDays = (referral: ReferralRow) => {
  const start = referral.sent_at ?? referral.created_at;
  const end = referral.completed_at ?? referral.returned_at ?? new Date().toISOString();
  return Math.max(0, dayDiff(start, end));
};

// ---------------------------------------------------------------- انواع داده

export type LetterRow = {
  id: string;
  letter_number: string;
  letter_date: string;
  recipient: string;
  subject: string;
  body: string;
  attachments: string;
  signer_name: string;
  signer_title: string;
  project_id: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  letter_kind: LetterKind;
  confidentiality: Confidentiality;
  urgency: Urgency;
  status: LetterStatus;
  sender_user_id: string | null;
  sender_party_id: string | null;
  sender_name: string;
  external_number: string;
  external_date: string;
  due_date: string | null;
  category: string;
  tags: string[] | null;
  reference_letter_id: string | null;
  parent_letter_id: string | null;
  closed_at: string | null;
  close_reason: string;
  voided_at: string | null;
  void_reason: string | null;
};

export type ReferralRow = {
  id: string;
  letter_id: string | null;
  task_id: string | null;
  from_user_id: string;
  to_user_id: string;
  action_kind: ReferralAction;
  instruction: string;
  due_date: string | null;
  status: ReferralStatus;
  sent_at: string | null;
  read_at: string | null;
  started_at: string | null;
  completed_at: string | null;
  returned_at: string | null;
  return_reason: string;
  parent_referral_id: string | null;
  chain_id: string;
  chain_level: number;
  parallel_group: string | null;
  completion_mode: "all" | "any";
  to_behalf_of: string | null;
  created_at: string;
};

/** پیوست کار: مسیر در R2، نام اصلی، حجم و نوع فایل */
export type TaskAttachment = {
  /** شناسه ثبت (اختیاری؛ برای ردیف‌های تازه ساخته می‌شود) */
  id?: string;
  /** زمان ثبت (اختیاری) */
  uploaded_at?: string;
  path: string;
  name: string;
  size: number;
  type: string;
};

export type TaskRow = {
  id: string;
  title: string;
  description: string;
  priority: string;
  attachments?: TaskAttachment[] | null;
  due_date: string | null;
  done: boolean;
  status: TaskStatus;
  progress: number;
  project_id: string | null;
  source_kind: string;
  source_id: string | null;
  parent_task_id: string | null;
  recurrence: string;
  completed_at: string | null;
  result_summary: string;
  checklist: unknown;
  assignee_id: string;
  created_by: string;
  created_at: string;
  updated_at: string;
};

export type ResultRow = {
  id: string;
  target_kind: "letter" | "task" | "referral" | "chain";
  target_id: string;
  kind: ResultKind;
  body: string;
  happened_at: string;
  document_ref: string;
  created_entity_kind: string | null;
  created_entity_id: string | null;
  created_entity_label: string;
  created_by: string;
  created_at: string;
};

export type FollowUpRow = {
  id: string;
  target_kind: FollowTarget;
  target_id: string | null;
  title: string;
  owner_id: string;
  next_date: string | null;
  method: FollowMethod;
  attempts: number;
  status: "open" | "done" | "cancelled";
  notes: string;
  created_by: string;
  created_at: string;
  updated_at: string;
};

export type FollowUpLogRow = {
  id: string;
  follow_up_id: string;
  happened_at: string;
  contact: string;
  summary: string;
  outcome: string;
  next_date: string | null;
  document_ref: string;
  created_by: string;
  created_at: string;
};

export type CommentRow = {
  id: string;
  entity_kind: "letter" | "task" | "referral" | "result";
  entity_id: string;
  body: string;
  mentions: string[] | null;
  created_by: string;
  created_at: string;
};

export type NotificationRow = {
  id: string;
  user_id: string;
  kind: string;
  title: string;
  body: string;
  link_module: string;
  link_id: string;
  read_at: string | null;
  created_at: string;
};

export type ProfileRow = {
  user_id: string;
  display_name: string;
  email: string;
  position: string | null;
  org_unit_id: string | null;
  manager_id: string | null;
  status: string;
  avatar_path: string | null;
};

export type OrgUnitRow = { id: string; name: string; parent_id: string | null; code: string };

export type ChainSummaryRow = {
  id: string;
  letter_id: string | null;
  task_id: string | null;
  chain_key: string;
  body: string;
  auto_generated: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
};

// ---------------------------------------------------------------- زنجیره

export type ChainNode = ReferralRow & { children: ChainNode[] };

/** ارجاع‌ها را به درخت تبدیل می‌کند؛ ریشه‌ها ارجاع‌های بدون والد هستند. */
export function buildReferralTree(referrals: ReferralRow[]): ChainNode[] {
  const nodes = new Map<string, ChainNode>();
  for (const referral of referrals) nodes.set(referral.id, { ...referral, children: [] });
  const roots: ChainNode[] = [];
  for (const node of nodes.values()) {
    const parent = node.parent_referral_id ? nodes.get(node.parent_referral_id) : undefined;
    if (parent) parent.children.push(node);
    else roots.push(node);
  }
  const sortByTime = (a: ChainNode, b: ChainNode) =>
    (a.sent_at ?? a.created_at).localeCompare(b.sent_at ?? b.created_at);
  const sortRecursive = (list: ChainNode[]) => {
    list.sort(sortByTime);
    for (const item of list) sortRecursive(item.children);
  };
  sortRecursive(roots);
  return roots;
}

export type ChainStats = {
  handoffs: number;
  returns: number;
  open: number;
  totalDays: number;
  dwell: { userId: string; days: number }[];
};

export function chainStats(referrals: ReferralRow[]): ChainStats {
  const dwellMap = new Map<string, number>();
  for (const referral of referrals) {
    dwellMap.set(referral.to_user_id, (dwellMap.get(referral.to_user_id) ?? 0) + referralDwellDays(referral));
  }
  const times = referrals.map((r) => r.sent_at ?? r.created_at).filter(Boolean).sort();
  const first = times[0];
  const totalDays = first ? Math.max(0, dayDiff(first, new Date().toISOString())) : 0;
  return {
    handoffs: referrals.length,
    returns: referrals.filter((r) => r.status === "returned").length,
    open: referrals.filter((r) => openReferralStatuses.includes(r.status)).length,
    totalDays,
    dwell: [...dwellMap.entries()]
      .map(([userId, days]) => ({ userId, days }))
      .sort((a, b) => b.days - a.days),
  };
}

/** گره‌های زنجیره به ترتیب زمانی (برای خط زمانی و برگ سیر) */
export function chainTimeline(referrals: ReferralRow[]): ReferralRow[] {
  return [...referrals].sort((a, b) => (a.sent_at ?? a.created_at).localeCompare(b.sent_at ?? b.created_at));
}

export type PersonName = (userId: string | null | undefined) => string;

/** خلاصهٔ یک‌صفحه‌ای زنجیره، ساخته‌شده از داده‌ها (قابل ویرایش توسط کاربر). */
export function buildChainSummary({
  letter,
  referrals,
  results,
  nameOf,
}: {
  letter: Pick<LetterRow, "letter_number" | "subject" | "status" | "created_by" | "due_date">;
  referrals: ReferralRow[];
  results: ResultRow[];
  nameOf: PersonName;
}): string {
  const stats = chainStats(referrals);
  const lines: string[] = [];
  lines.push(`موضوع: ${letter.subject || "—"}`);
  lines.push(`شمارهٔ نامه: ${letter.letter_number}`);
  lines.push(`مسیر ارجاع (${faNumber(stats.handoffs)} گام، ${faNumber(stats.returns)} برگشت):`);
  for (const step of chainTimeline(referrals)) {
    const dwell = referralDwellDays(step);
    lines.push(
      `• ${nameOf(step.from_user_id)} ← ${nameOf(step.to_user_id)}${
        step.to_behalf_of ? ` (به‌جای ${nameOf(step.to_behalf_of)})` : ""
      } — ${referralActionLabels[step.action_kind]} — ${referralStatusLabels[step.status]}${
        step.due_date ? ` — مهلت ${faDate(step.due_date)}` : ""
      } — ${faNumber(dwell)} روز`,
    );
    if (step.return_reason) lines.push(`  علت برگشت: ${step.return_reason}`);
  }
  if (results.length) {
    lines.push("نتیجه:");
    for (const result of results) {
      lines.push(`${resultKindLabels[result.kind]} — ${faDate(result.happened_at)} — ${result.body || "بدون توضیح"}`);
    }
  } else {
    lines.push("نتیجه: هنوز نتیجه‌ای ثبت نشده است.");
  }
  lines.push(
    `جمع: ${faNumber(stats.totalDays)} روز از اولین ارجاع تا امروز؛ ${
      stats.open ? `${faNumber(stats.open)} ارجاع باز` : "بدون ارجاع باز"
    }.`,
  );
  return lines.join("\n");
}

/** خلاصهٔ هفتگی شخصی */
export function buildWeeklyDigest({
  tasks,
  referrals,
  followUps,
  userId,
}: {
  tasks: TaskRow[];
  referrals: ReferralRow[];
  followUps: FollowUpRow[];
  userId: string;
}): string {
  const today = tehranToday();
  const mine = tasks.filter((task) => task.assignee_id === userId);
  const closed = mine.filter((task) => task.status === "done");
  const late = mine.filter((task) => task.status !== "done" && isPast(task.due_date));
  const waitingReferrals = referrals.filter(
    (r) => r.to_user_id === userId && openReferralStatuses.includes(r.status),
  );
  const lateReferrals = waitingReferrals.filter((r) => isPast(r.due_date));
  const dueFollowUps = followUps.filter((f) => f.owner_id === userId && f.status === "open" && f.next_date === today);
  return [
    `کارهای بسته‌شده: ${faNumber(closed.length)}`,
    `کارهای دیرکرد: ${faNumber(late.length)}`,
    `ارجاع‌های در انتظار شما: ${faNumber(waitingReferrals.length)} (${
      lateReferrals.length ? `${faNumber(lateReferrals.length)} دیرکرد` : "بدون دیرکرد"
    })`,
    `پیگیری‌های امروز: ${faNumber(dueFollowUps.length)}`,
  ].join(" · ");
}

/** متن وضعیت نامه بر اساس ارجاع‌ها و نتیجه‌ها (بستن بدون نتیجه ممنوع) */
export function letterClosureBlocker({
  letter,
  referrals,
  results,
}: {
  letter: Pick<LetterRow, "status">;
  referrals: ReferralRow[];
  results: ResultRow[];
}): string | null {
  if (letter.status === "archived" || letter.status === "voided") return null;
  if (referrals.some((r) => openReferralStatuses.includes(r.status)))
    return "این نامه ارجاع باز دارد؛ تا بسته‌شدن ارجاع‌ها قابل بایگانی نیست.";
  if (!results.length) return "برای بستن نامه باید ابتدا نتیجه ثبت شود.";
  return null;
}
