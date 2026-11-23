import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  BadgeDollarSign,
  Calculator,
  CheckCircle2,
  Circle,
  ClipboardList,
  Crown,
  Factory,
  FolderKanban,
  Mail,
  Megaphone,
  MessageCircle,
  Plus,
  ShoppingCart,
  StickyNote,
  Trash2,
  Truck,
  Users,
  WalletCards,
  Tags,
  Store,
  ChartNoAxesCombined,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import {
  appRoles,
  canAccessModuleForUser,
  roleLabels,
  type AppRole,
  type PortalModule,
} from "@/integrations/supabase/roles";
import type { PortalAuth } from "./auth-context";

type Tone = { bg: string; soft: string; text: string; ring: string };
const tones = {
  olive: { bg: "bg-desk-olive", soft: "bg-desk-olive/10", text: "text-desk-olive", ring: "border-desk-olive/30" },
  ocean: { bg: "bg-desk-ocean", soft: "bg-desk-ocean/10", text: "text-desk-ocean", ring: "border-desk-ocean/30" },
  emerald: { bg: "bg-desk-emerald", soft: "bg-desk-emerald/10", text: "text-desk-emerald", ring: "border-desk-emerald/30" },
  amber: { bg: "bg-desk-amber", soft: "bg-desk-amber/10", text: "text-desk-amber", ring: "border-desk-amber/30" },
  steel: { bg: "bg-desk-steel", soft: "bg-desk-steel/10", text: "text-desk-steel", ring: "border-desk-steel/30" },
  teal: { bg: "bg-desk-teal", soft: "bg-desk-teal/10", text: "text-desk-teal", ring: "border-desk-teal/30" },
  magenta: { bg: "bg-desk-magenta", soft: "bg-desk-magenta/10", text: "text-desk-magenta", ring: "border-desk-magenta/30" },
} satisfies Record<string, Tone>;
type ToneName = keyof typeof tones;

type Shortcut = { module: PortalModule; label: string; icon: LucideIcon; tone: ToneName };
type FocusItem = { label: string; module: PortalModule };
type DeskConfig = { title: string; tagline: string; icon: LucideIcon; tone: ToneName; focus: FocusItem[]; shortcuts: Shortcut[] };

const S = {
  calc: { module: "calculator", label: "متره جدید", icon: Calculator, tone: "ocean" },
  projects: { module: "projects", label: "پروژه‌ها و کارفرمایان", icon: FolderKanban, tone: "olive" },
  ledger: { module: "ledger", label: "مالی و حسابداری", icon: WalletCards, tone: "emerald" },
  suppliers: { module: "suppliers", label: "تأمین‌کنندگان و استعلام", icon: Store, tone: "amber" },
  logistics: { module: "logistics", label: "لجستیک و بارگیری", icon: Truck, tone: "steel" },
  site: { module: "site-logs", label: "گزارش روزانهٔ کارگاه", icon: ClipboardList, tone: "teal" },
  pricing: { module: "pricing", label: "قیمت‌های پایه", icon: Tags, tone: "amber" },
  users: { module: "users", label: "کاربران و پرسنل", icon: Users, tone: "magenta" },
  dashboard: { module: "dashboard", label: "داشبورد و گزارش‌ها", icon: ChartNoAxesCombined, tone: "olive" },
  letters: { module: "letters", label: "نامه‌های اداری", icon: Mail, tone: "steel" },
} satisfies Record<string, Shortcut>;

export const deskConfigs: Record<AppRole, DeskConfig> = {
  admin: {
    title: "میز کار مدیریت ارشد",
    tagline: "نمای کامل شرکت، مصوبات و رصد همهٔ واحدها",
    icon: Crown,
    tone: "olive",
    focus: [
      { label: "پیش‌فاکتورهای در انتظار تأیید", module: "calculator" },
      { label: "وضعیت نقدینگی و چک‌ها", module: "ledger" },
      { label: "عملکرد واحدها و پرسنل", module: "dashboard" },
    ],
    shortcuts: [S.dashboard, S.users, S.pricing, S.ledger, S.projects, S.letters, S.calc],
  },
  engineering: {
    title: "میز کار فنی و مهندسی",
    tagline: "متره، نقشه، مدل سه‌بعدی و کنترل فنی",
    icon: Calculator,
    tone: "ocean",
    focus: [
      { label: "متره‌های در دست بررسی", module: "projects" },
      { label: "کنترل نقشه پیش از تولید", module: "calculator" },
      { label: "پیگیری گزارش کارگاه‌ها", module: "site-logs" },
    ],
    shortcuts: [S.calc, S.projects, S.site, S.logistics, S.suppliers, S.letters],
  },
  accountant: {
    title: "میز کار مالی و حسابداری",
    tagline: "دریافت‌ها، پرداخت‌ها، چک‌ها و اسناد رسمی",
    icon: BadgeDollarSign,
    tone: "emerald",
    focus: [
      { label: "چک‌های سررسید این هفته", module: "ledger" },
      { label: "پیش‌پرداخت‌های کارفرمایان", module: "ledger" },
      { label: "حساب تأمین‌کنندگان", module: "ledger" },
    ],
    shortcuts: [S.ledger, S.projects, S.dashboard, S.letters],
  },
  procurement: {
    title: "میز کار تدارکات و خرید",
    tagline: "استعلام قیمت، مقایسهٔ تأمین‌کنندگان و پیگیری خرید",
    icon: ShoppingCart,
    tone: "amber",
    focus: [
      { label: "استعلام‌های باز", module: "suppliers" },
      { label: "مقایسهٔ قیمت آهن، لوله و پوشش", module: "suppliers" },
      { label: "محموله‌های در راه", module: "logistics" },
    ],
    shortcuts: [S.suppliers, S.calc, S.logistics, S.ledger, S.projects, S.letters],
  },
  factory: {
    title: "میز کار کارخانه و تولید",
    tagline: "برنامهٔ تولید، بارگیری و گزارش کارگاه",
    icon: Factory,
    tone: "steel",
    focus: [
      { label: "قطعات در صف تولید", module: "calculator" },
      { label: "بارگیری‌های امروز", module: "logistics" },
      { label: "گزارش کارگاه‌ها", module: "site-logs" },
    ],
    shortcuts: [S.logistics, S.site, S.calc, S.projects, S.letters],
  },
  sales: {
    title: "میز کار فروش و بازرگانی",
    tagline: "مشتریان، پیش‌فاکتورها و قراردادها",
    icon: FolderKanban,
    tone: "teal",
    focus: [
      { label: "متقاضیان جدید برای تماس", module: "projects" },
      { label: "پیش‌فاکتورهای در حال مذاکره", module: "calculator" },
      { label: "قراردادهای آمادهٔ امضا", module: "projects" },
    ],
    shortcuts: [S.projects, S.calc, S.ledger, S.suppliers, S.letters, S.site],
  },
  marketing: {
    title: "میز کار تولید محتوا و تبلیغات",
    tagline: "تقویم محتوا، کمپین‌ها و سرنخ‌های فروش",
    icon: Megaphone,
    tone: "magenta",
    focus: [
      { label: "محتوای این هفته (پست، ویدیو کارگاهی)", module: "dashboard" },
      { label: "عکس و فیلم پروژه‌های اجرا شده", module: "projects" },
      { label: "سرنخ‌های ورودی برای ارجاع به فروش", module: "projects" },
    ],
    shortcuts: [S.projects, S.dashboard, S.letters],
  },
};

type DeskTask = {
  id: string;
  title: string;
  priority: string;
  due_date: string | null;
  done: boolean;
  assignee_id: string;
  created_by: string;
};
type Person = { user_id: string; display_name: string };
type DeskLetter = { id: string; letter_number: string; subject: string; letter_date: string };
type TaskFilter = "all" | "open" | "urgent" | "done";

const taskFilters: { id: TaskFilter; label: string }[] = [
  { id: "all", label: "همه" },
  { id: "open", label: "باز" },
  { id: "urgent", label: "فوری" },
  { id: "done", label: "انجام‌شده" },
];

const priorityStyle: Record<string, { label: string; tone: ToneName }> = {
  urgent: { label: "فوری", tone: "magenta" },
  high: { label: "مهم", tone: "amber" },
  normal: { label: "عادی", tone: "teal" },
};

const noteTones: ToneName[] = ["amber", "teal", "magenta", "emerald", "ocean"];
type Note = { id: string; text: string; tone: ToneName };

export function WorkDesk({ auth, onNavigate }: { auth: PortalAuth; onNavigate: (m: PortalModule) => void }) {
  const isAdmin = auth.role === "admin";
  const [viewRole, setViewRole] = useState<AppRole>(auth.role);
  const desk = deskConfigs[viewRole];
  const tone = tones[desk.tone];
  const DeskIcon = desk.icon;

  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(t);
  }, []);
  const dateLabel = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(now);
  const timeLabel = new Intl.DateTimeFormat("fa-IR", { hour: "2-digit", minute: "2-digit" }).format(now);
  const hour = now.getHours();
  const greeting = hour < 12 ? "صبح بخیر" : hour < 17 ? "روز بخیر" : "عصر بخیر";

  const [tasks, setTasks] = useState<DeskTask[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [projectCount, setProjectCount] = useState<number | null>(null);
  const [letters, setLetters] = useState<DeskLetter[]>([]);
  const [taskFilter, setTaskFilter] = useState<TaskFilter>("all");
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState("normal");
  const [assignee, setAssignee] = useState(auth.userId);
  const [due, setDue] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [t, p, pr, l] = await Promise.all([
      supabase.from("desk_tasks").select("id,title,priority,due_date,done,assignee_id,created_by").order("done").order("created_at", { ascending: false }),
      supabase.from("profiles").select("user_id,display_name").eq("status", "active"),
      supabase.from("projects").select("id", { count: "exact", head: true }),
      supabase.from("official_letters").select("id,letter_number,subject,letter_date").order("created_at", { ascending: false }).limit(4),
    ]);
    if (t.error) {
      console.error("Unable to load desk tasks.", t.error);
      setError("کارهای میز کار بارگیری نشد؛ اتصال را بررسی کنید.");
    } else setTasks(t.data ?? []);
    if (!p.error) setPeople(p.data ?? []);
    if (!pr.error) setProjectCount(pr.count ?? 0);
    if (!l.error) setLetters(l.data ?? []);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const nameOf = (id: string) => (id === auth.userId ? "خودم" : people.find((x) => x.user_id === id)?.display_name || "همکار");
  const mine = tasks.filter((t) => t.assignee_id === auth.userId);
  const assignedByMe = tasks.filter((t) => t.created_by === auth.userId && t.assignee_id !== auth.userId);
  const openMine = mine.filter((t) => !t.done);
  const urgent = openMine.filter((t) => t.priority === "urgent").length;
  const doneMine = mine.filter((t) => t.done).length;
  const shownMine = mine.filter((t) =>
    taskFilter === "open" ? !t.done :
      taskFilter === "urgent" ? !t.done && t.priority === "urgent" :
        taskFilter === "done" ? t.done : true,
  );

  async function addTask(e: FormEvent) {
    e.preventDefault();
    const text = title.trim();
    if (!text) return;
    setBusy(true);
    setError("");
    const { error: err } = await supabase.from("desk_tasks").insert({
      title: text.slice(0, 300),
      priority,
      assignee_id: assignee,
      created_by: auth.userId,
      due_date: due || null,
    });
    setBusy(false);
    if (err) {
      console.error("Unable to add desk task.", err);
      setError("ثبت کار انجام نشد.");
      return;
    }
    setTitle("");
    setDue("");
    setPriority("normal");
    void load();
  }

  async function toggle(task: DeskTask) {
    setTasks((all) => all.map((t) => (t.id === task.id ? { ...t, done: !t.done } : t)));
    const { error: err } = await supabase.from("desk_tasks").update({ done: !task.done, updated_at: new Date().toISOString() }).eq("id", task.id);
    if (err) {
      setError("تغییر وضعیت ذخیره نشد.");
      void load();
    }
  }
  async function remove(task: DeskTask) {
    const { error: err } = await supabase.from("desk_tasks").delete().eq("id", task.id);
    if (err) setError("حذف انجام نشد.");
    void load();
  }

  // Personal sticky notes (kept on this device per user)
  const notesKey = `workdesk-notes-${auth.userId}`;
  const [notes, setNotes] = useState<Note[]>([]);
  const [noteText, setNoteText] = useState("");
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(notesKey);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) setNotes(parsed.filter((n): n is Note => typeof n?.id === "string" && typeof n?.text === "string" && n.tone in tones));
    } catch {
      setNotes([]);
    }
  }, [notesKey]);
  function saveNotes(next: Note[]) {
    setNotes(next);
    window.localStorage.setItem(notesKey, JSON.stringify(next));
  }
  function addNote(e: FormEvent) {
    e.preventDefault();
    const text = noteText.trim();
    if (!text) return;
    const toneName = noteTones[notes.length % noteTones.length] ?? "amber";
    saveNotes([{ id: crypto.randomUUID(), text: text.slice(0, 400), tone: toneName }, ...notes]);
    setNoteText("");
  }

  const shortcuts = useMemo(
    () => desk.shortcuts.filter((s) => viewRole !== auth.role || canAccessModuleForUser(auth.role, s.module, auth.permissions)),
    [desk, viewRole, auth],
  );

  const stats: {
    label: string; value: string; tone: ToneName; icon: LucideIcon;
    filter?: TaskFilter; module?: PortalModule;
  }[] = [
    { label: "کارهای باز من", value: openMine.length.toLocaleString("fa-IR"), tone: desk.tone, icon: ClipboardList, filter: "open" },
    { label: "کارهای فوری", value: urgent.toLocaleString("fa-IR"), tone: "magenta", icon: Circle, filter: "urgent" },
    { label: "انجام‌شده", value: doneMine.toLocaleString("fa-IR"), tone: "emerald", icon: CheckCircle2, filter: "done" },
    { label: "پروژه‌های شرکت", value: projectCount === null ? "—" : projectCount.toLocaleString("fa-IR"), tone: "ocean", icon: FolderKanban, module: "projects" },
  ];

  return (
    <div className="space-y-6">
      <section className={`relative overflow-hidden rounded-3xl ${tone.bg} p-6 text-primary-foreground shadow-elegant sm:p-8`}>
        <div className="pointer-events-none absolute -left-10 -top-10 size-48 rounded-full bg-card/10" />
        <div className="pointer-events-none absolute -bottom-16 left-32 size-56 rounded-full bg-card/10" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex size-16 items-center justify-center overflow-hidden rounded-2xl bg-card/20 ring-2 ring-card/40">
              {auth.profilePhoto ? <img src={auth.profilePhoto} alt="" className="size-full object-cover" /> : <DeskIcon className="size-8" />}
            </div>
            <div>
              <p className="text-sm opacity-90">{greeting}،</p>
              <h1 className="font-display text-2xl font-bold sm:text-3xl">{auth.displayName}</h1>
              <p className="mt-1 text-sm opacity-90">{desk.title} — {desk.tagline}</p>
            </div>
          </div>
          <div className="text-left">
            <p className="font-display text-3xl font-bold tabular-nums">{timeLabel}</p>
            <p className="text-sm opacity-90">{dateLabel}</p>
          </div>
        </div>
        {isAdmin && (
          <div className="relative mt-5 flex flex-wrap gap-2" role="tablist" aria-label="مشاهدهٔ میز کار واحدها">
            {appRoles.map((r) => (
              <button
                key={r}
                type="button"
                role="tab"
                aria-selected={viewRole === r}
                onClick={() => setViewRole(r)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${viewRole === r ? "bg-card text-foreground" : "bg-card/15 hover:bg-card/25"}`}
              >
                {r === "admin" ? "میز من" : roleLabels[r]}
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(({ label, value, tone: tn, icon: Icon, filter, module }) => {
          const active = !module && taskFilter === filter;
          return (
            <button
              key={label}
              type="button"
              onClick={() => (module ? onNavigate(module) : setTaskFilter(filter ?? "all"))}
              aria-pressed={module ? undefined : active}
              className={`rounded-2xl border bg-card p-4 text-right shadow-soft transition hover:-translate-y-0.5 hover:shadow-elegant ${tones[tn].ring} ${active ? "ring-2 ring-primary" : ""}`}
            >
              <div className={`mb-3 inline-flex size-10 items-center justify-center rounded-xl ${tones[tn].soft} ${tones[tn].text}`}>
                <Icon className="size-5" />
              </div>
              <p className="font-display text-2xl font-bold">{value}</p>
              <p className="text-xs text-muted-foreground">{label}</p>
            </button>
          );
        })}
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section className="rounded-3xl border border-border bg-card p-5 shadow-soft">
          <h2 className="mb-4 flex items-center gap-2 font-display text-lg font-bold">
            <ClipboardList className={`size-5 ${tone.text}`} /> کارتابل وظایف
          </h2>
          <form onSubmit={addTask} className="mb-4 grid gap-2 sm:grid-cols-[1fr_auto_auto_auto_auto]">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="کار جدید… مثلاً استعلام پروفیل ۸۰×۸۰" aria-label="عنوان کار" />
            <select value={priority} onChange={(e) => setPriority(e.target.value)} aria-label="اولویت" className="h-9 rounded-md border border-input bg-background px-2 text-sm">
              <option value="normal">عادی</option>
              <option value="high">مهم</option>
              <option value="urgent">فوری</option>
            </select>
            <select value={assignee} onChange={(e) => setAssignee(e.target.value)} aria-label="ارجاع به" className="h-9 max-w-40 rounded-md border border-input bg-background px-2 text-sm">
              <option value={auth.userId}>برای خودم</option>
              {people.filter((p) => p.user_id !== auth.userId).map((p) => (
                <option key={p.user_id} value={p.user_id}>{p.display_name}</option>
              ))}
            </select>
            <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} aria-label="مهلت" className="w-36" />
            <Button type="submit" disabled={busy || !title.trim()}><Plus className="size-4" /> افزودن</Button>
          </form>
          {error && <p role="alert" className="mb-3 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
          <div className="mb-3 flex flex-wrap gap-1.5">
            {taskFilters.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setTaskFilter(f.id)}
                aria-pressed={taskFilter === f.id}
                className={`rounded-full border px-3 py-1 text-xs transition ${taskFilter === f.id ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:bg-secondary"}`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <TaskList
            tasks={shownMine}
            empty={taskFilter === "all" ? "کاری برای شما ثبت نشده؛ اولین کار امروز را بنویسید." : "کاری با این فیلتر وجود ندارد."}
            nameOf={nameOf} me={auth.userId} isAdmin={isAdmin} onToggle={toggle} onRemove={remove} showFrom
          />
          {assignedByMe.length > 0 && (
            <>
              <h3 className="mb-2 mt-5 text-sm font-bold text-muted-foreground">ارجاع داده‌شده به همکاران</h3>
              <TaskList tasks={assignedByMe} empty="" nameOf={nameOf} me={auth.userId} isAdmin={isAdmin} onToggle={toggle} onRemove={remove} />
            </>
          )}
        </section>

        <div className="space-y-6">
          <section className="rounded-3xl border border-border bg-card p-5 shadow-soft">
            <h2 className="mb-4 font-display text-lg font-bold">دسترسی سریع</h2>
            <div className="grid grid-cols-2 gap-3">
              {shortcuts.map((s) => (
                <button
                  key={s.module + s.label}
                  type="button"
                  onClick={() => onNavigate(s.module)}
                  className={`flex flex-col items-start gap-2 rounded-2xl border ${tones[s.tone].ring} ${tones[s.tone].soft} p-3 text-right text-sm font-semibold transition hover:-translate-y-0.5 hover:shadow-soft`}
                >
                  <span className={`flex size-9 items-center justify-center rounded-xl ${tones[s.tone].bg} text-primary-foreground`}><s.icon className="size-4" /></span>
                  {s.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent("portal-open-staff-chat"))}
                className={`flex flex-col items-start gap-2 rounded-2xl border ${tones.teal.ring} ${tones.teal.soft} p-3 text-right text-sm font-semibold transition hover:-translate-y-0.5 hover:shadow-soft`}
              >
                <span className={`flex size-9 items-center justify-center rounded-xl ${tones.teal.bg} text-primary-foreground`}><MessageCircle className="size-4" /></span>
                چت سازمانی
              </button>
            </div>
          </section>

          <section className={`rounded-3xl border ${tone.ring} ${tone.soft} p-5`}>
            <h2 className={`mb-3 font-display text-lg font-bold ${tone.text}`}>تمرکز امروز این میز</h2>
            <ul className="space-y-2 text-sm">
              {desk.focus
                .filter((f) => viewRole !== auth.role || canAccessModuleForUser(auth.role, f.module, auth.permissions))
                .map((f) => (
                  <li key={f.label}>
                    <button
                      type="button"
                      onClick={() => onNavigate(f.module)}
                      className="flex w-full items-center gap-2 text-right transition hover:underline"
                    >
                      <span className={`size-2 rounded-full ${tone.bg}`} />{f.label}
                    </button>
                  </li>
                ))}
            </ul>
          </section>

          <section className="rounded-3xl border border-border bg-card p-5 shadow-soft">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold">
                <Mail className="size-5 text-desk-steel" /> آخرین نامه‌های اداری
              </h2>
              <Button type="button" variant="ghost" size="sm" onClick={() => onNavigate("letters")}>
                همهٔ نامه‌ها
              </Button>
            </div>
            {letters.length === 0 ? (
              <p className="text-sm text-muted-foreground">نامهٔ اداری ثبت نشده است.</p>
            ) : (
              <ul className="space-y-2">
                {letters.map((letter) => (
                  <li key={letter.id}>
                    <button
                      type="button"
                      onClick={() => onNavigate("letters")}
                      className="flex w-full items-center justify-between gap-2 rounded-xl border border-border p-2 text-right text-xs transition hover:bg-secondary"
                    >
                      <span className="min-w-0 truncate font-semibold">{letter.subject || "بدون موضوع"}</span>
                      <span className="shrink-0 text-muted-foreground">{letter.letter_number}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <section className="rounded-3xl border border-border bg-card p-5 shadow-soft">
        <h2 className="mb-4 flex items-center gap-2 font-display text-lg font-bold"><StickyNote className="size-5 text-desk-amber" /> یادداشت‌های من</h2>
        <form onSubmit={addNote} className="mb-4 flex gap-2">
          <Input value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="یادداشت سریع، شماره تماس، یادآوری فردا…" aria-label="یادداشت جدید" />
          <Button type="submit" variant="outline" disabled={!noteText.trim()}><Plus className="size-4" /> سنجاق</Button>
        </form>
        {notes.length === 0 ? (
          <p className="text-sm text-muted-foreground">هنوز یادداشتی سنجاق نکرده‌اید.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {notes.map((n) => (
              <div key={n.id} className={`group relative min-h-24 rounded-2xl border ${tones[n.tone].ring} ${tones[n.tone].soft} p-4 text-sm leading-6`}>
                <p className="whitespace-pre-wrap pl-6">{n.text}</p>
                <button type="button" aria-label="حذف یادداشت" onClick={() => saveNotes(notes.filter((x) => x.id !== n.id))} className="absolute left-2 top-2 rounded p-1 text-muted-foreground hover:text-destructive">
                  <Trash2 className="size-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function TaskList({
  tasks, empty, nameOf, me, isAdmin, onToggle, onRemove, showFrom = false,
}: {
  tasks: DeskTask[]; empty: string; nameOf: (id: string) => string; me: string; isAdmin: boolean;
  onToggle: (t: DeskTask) => void; onRemove: (t: DeskTask) => void; showFrom?: boolean;
}) {
  if (tasks.length === 0) return empty ? <p className="rounded-xl bg-secondary/50 p-4 text-center text-sm text-muted-foreground">{empty}</p> : null;
  return (
    <ul className="space-y-2">
      {tasks.map((t) => {
        const pr = priorityStyle[t.priority] ?? priorityStyle["normal"]!;
        const pt = tones[pr.tone];
        return (
          <li key={t.id} className={`flex items-center gap-3 rounded-xl border border-border p-3 transition ${t.done ? "opacity-60" : "bg-background"}`}>
            <button type="button" onClick={() => onToggle(t)} aria-label={t.done ? "بازگردانی کار" : "انجام شد"} className={t.done ? "text-desk-emerald" : "text-muted-foreground hover:text-desk-emerald"}>
              {t.done ? <CheckCircle2 className="size-5" /> : <Circle className="size-5" />}
            </button>
            <div className="min-w-0 flex-1">
              <p className={`text-sm font-medium ${t.done ? "line-through" : ""}`}>{t.title}</p>
              <p className="text-xs text-muted-foreground">
                {showFrom ? (t.created_by === me ? "ثبت توسط خودم" : `از طرف ${nameOf(t.created_by)}`) : `برای ${nameOf(t.assignee_id)}`}
                {t.due_date && ` · مهلت ${new Intl.DateTimeFormat("fa-IR-u-ca-persian", { day: "numeric", month: "long" }).format(new Date(t.due_date))}`}
              </p>
            </div>
            <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${pt.soft} ${pt.text}`}>{pr.label}</span>
            {(t.created_by === me || isAdmin) && (
              <button type="button" onClick={() => onRemove(t)} aria-label="حذف کار" className="text-muted-foreground hover:text-destructive"><Trash2 className="size-4" /></button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
