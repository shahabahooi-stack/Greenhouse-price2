import { type ReactNode } from "react";
import { AlertTriangle, ChevronLeft, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ApiError } from "./api";
import {
  faDate,
  faDateTime,
  faNumber,
  referralActionLabels,
  referralStatusLabels,
  referralStatusTone,
  referralDwellDays,
  isPast,
  type ChainNode,
  type ProfileRow,
  type ReferralRow,
} from "@/lib/workdesk";
import { cn } from "@/lib/utils";

export const TODAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tehran" }).format(new Date());

export function Chip({
  children,
  className,
  title,
}: {
  children: ReactNode;
  className?: string | undefined;
  title?: string | undefined;
}) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
        className ?? "bg-muted text-muted-foreground",
      )}
    >
      {children}
    </span>
  );
}

export function ErrorNotice({ error, onClose }: { error: ApiError; onClose?: () => void }) {
  if (!error) return null;
  return (
    <div
      role="alert"
      className="rounded-2xl border border-destructive/30 bg-destructive/8 p-4 text-sm text-destructive"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="flex items-start gap-2 font-semibold">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <span>{error.message}</span>
        </p>
        {onClose && (
          <button type="button" onClick={onClose} aria-label="بستن پیام خطا" className="shrink-0 opacity-70">
            <X className="size-4" />
          </button>
        )}
      </div>
      {error.technical && (
        <details className="mt-2 text-xs opacity-80">
          <summary className="cursor-pointer">جزئیات خطا</summary>
          <p dir="ltr" className="mt-1 break-all font-mono text-[11px]">
            {error.technical}
          </p>
        </details>
      )}
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block min-w-0 space-y-1.5">
      <span className="text-xs font-semibold text-muted-foreground">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-muted-foreground">{hint}</span>}
    </label>
  );
}

export function SelectInput({
  value,
  onChange,
  options,
  className,
  ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  options: readonly { value: string; label: string }[];
  className?: string;
  ariaLabel?: string;
}) {
  return (
    <select
      aria-label={ariaLabel}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={cn(
        "h-10 w-full rounded-xl border border-input bg-card px-3 text-sm font-medium outline-none focus:border-primary focus:ring-2 focus:ring-ring/20",
        className,
      )}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

export function PersonSelect({
  value,
  onChange,
  people,
  placeholder = "انتخاب کنید",
  exclude,
}: {
  value: string;
  onChange: (value: string) => void;
  people: ProfileRow[];
  placeholder?: string;
  exclude?: string;
}) {
  return (
    <SelectInput
      ariaLabel="انتخاب شخص"
      value={value}
      onChange={onChange}
      options={[
        { value: "", label: placeholder },
        ...people
          .filter((person) => person.user_id !== exclude && person.status === "active")
          .map((person) => ({
            value: person.user_id,
            label: `${person.display_name || person.email}${person.position ? ` — ${person.position}` : ""}`,
          })),
      ]}
    />
  );
}

export function TextInput(props: React.ComponentProps<typeof Input>) {
  return <Input {...props} className={cn("h-10 rounded-xl", props.className)} />;
}

export function TextArea(props: React.ComponentProps<typeof Textarea>) {
  return <Textarea {...props} className={cn("min-h-24 rounded-xl", props.className)} />;
}

export function Panel({
  title,
  subtitle,
  actions,
  children,
  className,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-2xl border border-border/70 bg-card/85 shadow-soft", className)}>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 px-4 py-3">
        <div className="min-w-0">
          <h2 className="truncate font-display text-base font-bold">{title}</h2>
          {subtitle && <p className="mt-0.5 text-[11px] text-muted-foreground">{subtitle}</p>}
        </div>
        {actions}
      </header>
      <div className="p-4">{children}</div>
    </section>
  );
}

export function Stat({ label, value, tone }: { label: string; value: ReactNode; tone?: string }) {
  return (
    <div className="rounded-2xl border border-border/60 bg-card/80 p-4">
      <p className="text-[11px] font-semibold text-muted-foreground">{label}</p>
      <p className={cn("mt-1.5 font-display text-2xl font-extrabold tabular-nums", tone)}>{value}</p>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-10 text-center text-sm text-muted-foreground">{children}</p>;
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  wide,
  footer,
  printable,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  wide?: boolean;
  footer?: ReactNode;
  printable?: boolean;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/55 p-3 backdrop-blur-sm sm:p-6">
      {printable && (
        <style>{`@media print {
          body * { visibility: hidden !important; }
          .wd-print-area, .wd-print-area * { visibility: visible !important; }
          .wd-print-area { position: absolute; inset: 0; width: 100%; background: #fff; color: #000; }
          .wd-no-print { display: none !important; }
        }`}</style>
      )}
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          "my-4 w-full rounded-3xl border border-border bg-background shadow-elegant",
          wide ? "max-w-5xl" : "max-w-2xl",
          printable && "wd-print-area",
        )}
      >
        <header className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-1 wd-no-print">
            {footer}
            <Button variant="ghost" size="icon" onClick={onClose} aria-label="بستن">
              <X className="size-4" />
            </Button>
          </div>
        </header>
        <div className="px-5 py-4">{children}</div>
      </div>
    </div>
  );
}

export const nameOfFactory = (people: ProfileRow[]) => (userId: string | null | undefined) => {
  if (!userId) return "—";
  const person = people.find((item) => item.user_id === userId);
  return person ? person.display_name || person.email : "کاربر ناشناس";
};

/** درخت زنجیرهٔ ارجاع */
export function ChainTree({
  nodes,
  nameOf,
  depth = 0,
}: {
  nodes: ChainNode[];
  nameOf: (id: string | null | undefined) => string;
  depth?: number;
}) {
  if (!nodes.length) return null;
  return (
    <ul className={cn("space-y-2", depth > 0 && "mt-2 border-r border-dashed border-border pr-3")}>
      {nodes.map((node) => {
        const late = isPast(node.due_date) && !["done", "cancelled", "reclaimed"].includes(node.status);
        return (
          <li key={node.id} className="space-y-2">
            <div
              className={cn(
                "rounded-xl border px-3 py-2 text-xs",
                late ? "border-destructive/40 bg-destructive/5" : "border-border/70 bg-card/70",
              )}
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-bold">{nameOf(node.from_user_id)}</span>
                <ChevronLeft className="size-3 text-muted-foreground" aria-hidden />
                <span className="font-bold">{nameOf(node.to_user_id)}</span>
                {node.to_behalf_of && (
                  <Chip className="bg-violet-500/12 text-violet-700 dark:text-violet-300">
                    به‌جای {nameOf(node.to_behalf_of)}
                  </Chip>
                )}
                <Chip>{referralActionLabels[node.action_kind]}</Chip>
                <Chip className={referralStatusTone[node.status]}>{referralStatusLabels[node.status]}</Chip>
                <Chip className={late ? "bg-destructive/12 text-destructive" : undefined}>
                  {late ? `تأخیر · مهلت ${faDate(node.due_date)}` : `${faNumber(referralDwellDays(node))} روز`}
                </Chip>
              </div>
              {node.instruction && <p className="mt-1.5 leading-6 text-muted-foreground">{node.instruction}</p>}
            </div>
            <ChainTree nodes={node.children} nameOf={nameOf} depth={depth + 1} />
          </li>
        );
      })}
    </ul>
  );
}

/** خط زمانی زنجیره */
export function ChainTimeline({
  referrals,
  nameOf,
}: {
  referrals: ReferralRow[];
  nameOf: (id: string | null | undefined) => string;
}) {
  return (
    <ol className="space-y-2">
      {referrals.map((referral) => {
        const late = isPast(referral.due_date) && !["done", "cancelled", "reclaimed"].includes(referral.status);
        return (
          <li key={referral.id} className="flex gap-2 text-xs">
            <span
              className={cn(
                "mt-1 size-2.5 shrink-0 rounded-full",
                late ? "bg-destructive" : "bg-primary",
              )}
              aria-hidden
            />
            <div className="min-w-0">
              <p className="font-semibold">
                {nameOf(referral.from_user_id)} ← {nameOf(referral.to_user_id)}
                <span className="mr-2 font-normal text-muted-foreground">
                  {referralActionLabels[referral.action_kind]} · {faDateTime(referral.sent_at)}
                </span>
              </p>
              <p className="text-muted-foreground">
                خوانده: {faDateTime(referral.read_at)} · انجام: {faDateTime(referral.completed_at)} · ماندگاری:{" "}
                {faNumber(referralDwellDays(referral))} روز
              </p>
              {referral.return_reason && <p className="text-orange-700 dark:text-orange-300">برگشت: {referral.return_reason}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
