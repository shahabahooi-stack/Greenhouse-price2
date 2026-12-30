import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";
import {
  ArrowUpLeft,
  BadgeDollarSign,
  Calculator,
  ChartNoAxesCombined,
  CheckCircle2,
  Circle,
  ClipboardList,
  Crown,
  Factory,
  FolderKanban,
  FileText,
  Mail,
  Megaphone,
  MessageCircle,
  Plus,
  ShoppingCart,
  StickyNote,
  Store,
  Tags,
  Trash2,
  Truck,
  Users,
  WalletCards,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { FaDateInput } from "@/components/ui/fa-date-input";
import { Input } from "@/components/ui/input";
import { supabase, selectBatch } from "@/integrations/store/client";
import {
  parseSentProformas,
  SENT_PROFORMAS_KEY,
  type SentProforma,
} from "@/lib/sent-proformas";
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
  violet: { bg: "bg-desk-violet", soft: "bg-desk-violet/10", text: "text-desk-violet", ring: "border-desk-violet/30" },
  indigo: { bg: "bg-desk-indigo", soft: "bg-desk-indigo/10", text: "text-desk-indigo", ring: "border-desk-indigo/30" },
  sky: { bg: "bg-desk-sky", soft: "bg-desk-sky/10", text: "text-desk-sky", ring: "border-desk-sky/30" },
  plum: { bg: "bg-desk-plum", soft: "bg-desk-plum/10", text: "text-desk-plum", ring: "border-desk-plum/30" },
  copper: { bg: "bg-desk-copper", soft: "bg-desk-copper/10", text: "text-desk-copper", ring: "border-desk-copper/30" },
  lime: { bg: "bg-desk-lime", soft: "bg-desk-lime/10", text: "text-desk-lime", ring: "border-desk-lime/30" },
} satisfies Record<string, Tone>;
type ToneName = keyof typeof tones;

const toneVar = (name: ToneName) => ({ "--tone": `var(--desk-${name})` }) as CSSProperties;

type Shortcut = { module: PortalModule; label: string; icon: LucideIcon; tone: ToneName };
type FocusItem = { label: string; module: PortalModule };
type DeskConfig = { title: string; tagline: string; icon: LucideIcon; tone: ToneName; focus: FocusItem[]; shortcuts: Shortcut[] };

const S = {
  calc: { module: "calculator", label: "متره جدید", icon: Calculator, tone: "sky" },
  projects: { module: "projects", label: "پروژه‌ها و کارفرمایان", icon: FolderKanban, tone: "olive" },
  ledger: { module: "ledger", label: "مالی و حسابداری", icon: WalletCards, tone: "emerald" },
  suppliers: { module: "suppliers", label: "تأمین‌کنندگان و استعلام", icon: Store, tone: "copper" },
  logistics: { module: "logistics", label: "لجستیک و بارگیری", icon: Truck, tone: "steel" },
  site: { module: "site-logs", label: "گزارش روزانهٔ کارگاه", icon: ClipboardList, tone: "teal" },
  pricing: { module: "pricing", label: "قیمت‌های پایه", icon: Tags, tone: "amber" },
  users: { module: "users", label: "کاربران و پرسنل", icon: Users, tone: "magenta" },
  dashboard: { module: "dashboard", label: "داشبورد و گزارش‌ها", icon: ChartNoAxesCombined, tone: "indigo" },
  letters: { module: "letters", label: "نامه‌های اداری", icon: Mail, tone: "violet" },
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
  viewer: {
    title: "میز کار ناظر",
    tagline: "مشاهدهٔ نامه‌ها، کارها و پیگیری‌ها بدون امکان ثبت",
    icon: Mail,
    tone: "violet",
    focus: [
      { label: "نامه‌های جاری", module: "letters" },
      { label: "پروژه‌ها و پرونده‌ها", module: "projects" },
      { label: "داشبورد و گزارش‌ها", module: "dashboard" },
    ],
    shortcuts: [S.letters, S.projects, S.dashboard],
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
type RecentProject = {
  id: string;
  name: string;
  customer_name: string;
  status: string;
  area_sqm: number | null;
  updated_at: string;
};
type TaskFilter = "all" | "open" | "urgent" | "done";

const taskFilters: { id: TaskFilter; label: string }[] = [
  { id: "all", label: "همه" },
  { id: "open", label: "باز" },
  { id: "urgent", label: "فوری" },
  { id: "done", label: "انجام‌شده" },
];

const priorityStyle: Record<string, { label: string; tone: ToneName }> = {
  urgent: { label: "فوری", tone: "magenta" },
  high: { label: "مهم", tone: "copper" },
  normal: { label: "عادی", tone: "teal" },
};

const noteTones: ToneName[] = ["amber", "teal", "plum", "emerald", "sky"];
type Note = { id: string; text: string; tone: ToneName };

type OverviewCache = {
  key: string;
  tasks: DeskTask[];
  people: Person[];
  projectCount: number | null;
  recentProjects: RecentProject[];
  recentProformas: SentProforma[];
  letters: DeskLetter[];
  time: number;
};

// کش کوتاه‌مدت «یک نگاه» تا برگشتن دوباره به میز کار همان چهار درخواست را تکرار نکند.
let overviewCache: OverviewCache | null = null;
const OVERVIEW_CACHE_TTL = 60_000;

export function WorkDesk({ auth, onNavigate }: { auth: PortalAuth; onNavigate: (m: PortalModule) => void }) {
  const isAdmin = auth.role === "admin";
  const [viewRole, setViewRole] = useState<AppRole>(auth.role);
  const desk = deskConfigs[viewRole];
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

  const overviewKey = auth.userId;
  const cachedOverview =
    overviewCache !== null &&
    overviewCache.key === overviewKey &&
    Date.now() - overviewCache.time < OVERVIEW_CACHE_TTL
      ? overviewCache
      : null;
  const [tasks, setTasks] = useState<DeskTask[]>(cachedOverview?.tasks ?? []);
  const [people, setPeople] = useState<Person[]>(cachedOverview?.people ?? []);
  const [projectCount, setProjectCount] = useState<number | null>(
    cachedOverview?.projectCount ?? null,
  );
  const [recentProjects, setRecentProjects] = useState<RecentProject[]>(
    cachedOverview?.recentProjects ?? [],
  );
  const [recentProformas, setRecentProformas] = useState<SentProforma[]>(
    cachedOverview?.recentProformas ?? [],
  );
  const [letters, setLetters] = useState<DeskLetter[]>(cachedOverview?.letters ?? []);
  const [taskFilter, setTaskFilter] = useState<TaskFilter>("all");
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState("normal");
  const [assignee, setAssignee] = useState(auth.userId);
  const [due, setDue] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [t, p, pr, l, rp, sp] = await selectBatch([
      supabase.from("desk_tasks").select("id,title,priority,due_date,done,assignee_id,created_by").order("done").order("created_at", { ascending: false }),
      supabase.from("profiles").select("user_id,display_name").eq("status", "active"),
      supabase.from("projects").select("id", { count: "exact", head: true }),
      supabase.from("official_letters").select("id,letter_number,subject,letter_date").order("created_at", { ascending: false }).limit(4),
      supabase
        .from("projects")
        .select("id,name,customer_name,status,area_sqm,updated_at")
        .order("updated_at", { ascending: false })
        .limit(5),
      supabase
        .from("sent_proformas")
        .select("id,customer,number,date,sentAt,totalRial,squareMetres,dimensions,followUpRequired,followUpResult,actionStatus")
        .order("sentAt", { ascending: false })
        .limit(5),
    ]);
    if (t.error) {
      console.error("Unable to load desk tasks.", t.error);
      setError("کارهای میز کار بارگیری نشد؛ اتصال را بررسی کنید.");
    } else setTasks(t.data ?? []);
    if (!p.error) setPeople(p.data ?? []);
    if (!pr.error) setProjectCount(pr.count ?? 0);
    if (!l.error) setLetters(l.data ?? []);
    let projects5: RecentProject[] = [];
    if (!rp.error) {
      projects5 = (rp.data ?? []) as RecentProject[];
      setRecentProjects(projects5);
    }
    let proformas5: SentProforma[] = [];
    if (!sp.error && sp.data) {
      try {
        proformas5 = parseSentProformas(JSON.stringify(sp.data)).slice(0, 5);
      } catch {
        proformas5 = [];
      }
    }
    if (proformas5.length === 0) {
      try {
        proformas5 = parseSentProformas(window.localStorage.getItem(SENT_PROFORMAS_KEY))
          .sort((a, b) => b.sentAt.localeCompare(a.sentAt))
          .slice(0, 5);
      } catch {
        proformas5 = [];
      }
    }
    setRecentProformas(proformas5);
    if (!t.error && !p.error && !pr.error && !l.error) {
      overviewCache = {
        key: auth.userId,
        tasks: t.data ?? [],
        people: p.data ?? [],
        projectCount: pr.count ?? 0,
        recentProjects: projects5,
        recentProformas: proformas5,
        letters: l.data ?? [],
        time: Date.now(),
      };
    }
  }, [auth.userId]);
  useEffect(() => {
    const cached =
      overviewCache !== null &&
      overviewCache.key === auth.userId &&
      Date.now() - overviewCache.time < OVERVIEW_CACHE_TTL;
    if (cached) return;
    void load();
  }, [load, auth.userId]);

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
    } else {
      overviewCache = null;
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
    { label: "پروژه‌های شرکت", value: projectCount === null ? "—" : projectCount.toLocaleString("fa-IR"), tone: "indigo", icon: FolderKanban, module: "projects" },
  ];

  return (
    <div className="space-y-5">
      <section className="desk-hero" style={toneVar(desk.tone)}>
        <div className="relative z-10 flex flex-wrap items-start justify-between gap-5">
          <div className="flex min-w-0 items-center gap-4">
            <div className="desk-avatar">
              {auth.profilePhoto ? (
                <img src={auth.profilePhoto} alt="" className="size-full object-cover" />
              ) : (
                <DeskIcon className="size-8" />
              )}
            </div>
            <div className="min-w-0">
              <p className="desk-hero-eyebrow">{greeting}، به پورتال خوش آمدید</p>
              <h1 className="desk-hero-title truncate">{auth.displayName}</h1>
              <p className="desk-hero-sub">{desk.title} · {desk.tagline}</p>
            </div>
          </div>
          <div className="desk-clock">
            <p className="desk-clock-time tabular-nums">{timeLabel}</p>
            <p className="desk-clock-date">{dateLabel}</p>
          </div>
        </div>
        {isAdmin && (
          <div className="relative z-10 mt-5 flex flex-wrap gap-1.5" role="tablist" aria-label="مشاهدهٔ میز کار واحدها">
            {appRoles.map((r) => (
              <button
                key={r}
                type="button"
                role="tab"
                aria-selected={viewRole === r}
                data-active={viewRole === r}
                onClick={() => setViewRole(r)}
                className="desk-hero-tab"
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
              data-active={active}
              style={toneVar(tn)}
              className="desk-stat"
            >
              <span className="desk-stat-icon">
                <Icon className="size-[18px]" />
              </span>
              <p className="desk-stat-value">{value}</p>
              <p className="desk-stat-label">{label}</p>
              <ArrowUpLeft className="desk-stat-arrow" />
            </button>
          );
        })}
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <section className="desk-panel">
          <h2 className="desk-panel-head">
            <span className="desk-panel-icon" style={toneVar(desk.tone)}>
              <ClipboardList className="size-4" />
            </span>
            کارتابل وظایف
            <span className="desk-count">{openMine.length}</span>
          </h2>
          <form onSubmit={addTask} className="mb-4 grid gap-2 sm:grid-cols-[1fr_auto_auto_auto_auto]">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="کار جدید… مثلاً استعلام پروفیل ۸۰×۸۰" aria-label="عنوان کار" />
            <select value={priority} onChange={(e) => setPriority(e.target.value)} aria-label="اولویت" className="h-9 rounded-xl border border-input bg-card px-2 text-sm">
              <option value="normal">عادی</option>
              <option value="high">مهم</option>
              <option value="urgent">فوری</option>
            </select>
            <select value={assignee} onChange={(e) => setAssignee(e.target.value)} aria-label="ارجاع به" className="h-9 max-w-40 rounded-xl border border-input bg-card px-2 text-sm">
              <option value={auth.userId}>برای خودم</option>
              {people.filter((p) => p.user_id !== auth.userId).map((p) => (
                <option key={p.user_id} value={p.user_id}>{p.display_name}</option>
              ))}
            </select>
            <FaDateInput value={due} onChange={setDue} ariaLabel="مهلت" className="w-36" />
            <Button type="submit" disabled={busy || !title.trim()}><Plus className="size-4" /> افزودن</Button>
          </form>
          {error && <p role="alert" className="mb-3 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
          <div className="mb-3 flex flex-wrap gap-1.5">
            {taskFilters.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setTaskFilter(f.id)}
                aria-pressed={taskFilter === f.id}
                data-active={taskFilter === f.id}
                className="desk-chip"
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
              <h3 className="mb-2 mt-5 text-xs font-bold tracking-wide text-muted-foreground">ارجاع داده‌شده به همکاران</h3>
              <TaskList tasks={assignedByMe} empty="" nameOf={nameOf} me={auth.userId} isAdmin={isAdmin} onToggle={toggle} onRemove={remove} />
            </>
          )}
        </section>

        <div className="space-y-5">
          <section className="desk-panel">
            <h2 className="desk-panel-head">
              <span className="desk-panel-icon" style={toneVar("sky")}>
                <ArrowUpLeft className="size-4" />
              </span>
              دسترسی سریع
            </h2>
            <div className="grid grid-cols-2 gap-2.5">
              {shortcuts.map((s) => (
                <button
                  key={s.module + s.label}
                  type="button"
                  onClick={() => onNavigate(s.module)}
                  style={toneVar(s.tone)}
                  className="desk-shortcut"
                >
                  <span className="desk-shortcut-icon"><s.icon className="size-4" /></span>
                  {s.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent("portal-open-staff-chat"))}
                style={toneVar("plum")}
                className="desk-shortcut"
              >
                <span className="desk-shortcut-icon"><MessageCircle className="size-4" /></span>
                چت سازمانی
              </button>
            </div>
          </section>

          <section className="desk-focus" style={toneVar(desk.tone)}>
            <h2 className="mb-3 flex items-center gap-2 font-display text-[15px] font-extrabold" style={{ color: "color-mix(in oklch, var(--tone) 82%, black)" }}>
              <span className="size-2 rounded-full" style={{ background: "var(--tone)" }} />
              تمرکز امروز این میز
            </h2>
            <ul className="space-y-1.5 text-sm">
              {desk.focus
                .filter((f) => viewRole !== auth.role || canAccessModuleForUser(auth.role, f.module, auth.permissions))
                .map((f) => (
                  <li key={f.label}>
                    <button
                      type="button"
                      onClick={() => onNavigate(f.module)}
                      className="group flex w-full items-center gap-2 rounded-lg px-1.5 py-1 text-right text-[13px] transition hover:bg-white/70"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-[var(--tone)] opacity-70" />
                      {f.label}
                      <ArrowUpLeft className="ms-auto size-3.5 opacity-0 transition group-hover:opacity-100" />
                    </button>
                  </li>
                ))}
            </ul>
          </section>

          <section className="desk-panel">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="desk-panel-head mb-0">
                <span className="desk-panel-icon" style={toneVar("violet")}>
                  <Mail className="size-4" />
                </span>
                آخرین نامه‌های اداری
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
                    <button type="button" onClick={() => onNavigate("letters")} className="desk-letter">
                      <span className="min-w-0 truncate font-semibold">{letter.subject || "بدون موضوع"}</span>
                      <span className="shrink-0 font-mono text-[10px] text-muted-foreground">{letter.letter_number}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {canAccessModuleForUser(auth.role, "projects", auth.permissions) && (
            <section className="desk-panel">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="desk-panel-head mb-0">
                  <span className="desk-panel-icon" style={toneVar("olive")}>
                    <FolderKanban className="size-4" />
                  </span>
                  پروژه‌های اخیر
                </h2>
                <Button type="button" variant="ghost" size="sm" onClick={() => onNavigate("projects")}>
                  همهٔ پروژه‌ها
                </Button>
              </div>
              {recentProjects.length === 0 ? (
                <p className="text-sm text-muted-foreground">هنوز پروژه‌ای ثبت نشده است.</p>
              ) : (
                <ul className="space-y-2">
                  {recentProjects.map((project) => (
                    <li key={project.id}>
                      <button type="button" onClick={() => onNavigate("projects")} className="desk-letter">
                        <span className="min-w-0">
                          <span className="block truncate font-semibold">{project.name || "بدون عنوان"}</span>
                          <span className="block truncate text-[10.5px] text-muted-foreground">
                            {project.customer_name || "—"}
                            {project.area_sqm ? ` · ${Number(project.area_sqm).toLocaleString("fa-IR")} متر مربع` : ""}
                          </span>
                        </span>
                        <span className="shrink-0 text-[10.5px] text-muted-foreground">
                          {new Intl.DateTimeFormat("fa-IR-u-ca-persian", { day: "numeric", month: "short" }).format(new Date(project.updated_at))}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {canAccessModuleForUser(auth.role, "calculator", auth.permissions) && (
            <section className="desk-panel">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="desk-panel-head mb-0">
                  <span className="desk-panel-icon" style={toneVar("amber")}>
                    <FileText className="size-4" />
                  </span>
                  پیش‌فاکتورهای اخیر
                </h2>
                <Button type="button" variant="ghost" size="sm" onClick={() => onNavigate("calculator")}>
                  متره و پیش‌فاکتور
                </Button>
              </div>
              {recentProformas.length === 0 ? (
                <p className="text-sm text-muted-foreground">هنوز پیش‌فاکتور ارسالی ثبت نشده است.</p>
              ) : (
                <ul className="space-y-2">
                  {recentProformas.map((proforma) => (
                    <li key={proforma.id}>
                      <button type="button" onClick={() => onNavigate("calculator")} className="desk-letter">
                        <span className="min-w-0">
                          <span className="block truncate font-semibold">{proforma.customer}</span>
                          <span className="block truncate text-[10.5px] text-muted-foreground">
                            شماره {proforma.number} · {Number(proforma.totalRial).toLocaleString("fa-IR")} ریال
                          </span>
                        </span>
                        <span className="shrink-0 text-[10.5px] text-muted-foreground">
                          {new Intl.DateTimeFormat("fa-IR-u-ca-persian", { day: "numeric", month: "short" }).format(new Date(proforma.sentAt))}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
      </div>

      <section className="desk-panel">
        <h2 className="desk-panel-head">
          <span className="desk-panel-icon" style={toneVar("amber")}>
            <StickyNote className="size-4" />
          </span>
          یادداشت‌های من
        </h2>
        <form onSubmit={addNote} className="mb-4 flex gap-2">
          <Input value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="یادداشت سریع، شماره تماس، یادآوری فردا…" aria-label="یادداشت جدید" />
          <Button type="submit" variant="outline" disabled={!noteText.trim()}><Plus className="size-4" /> سنجاق</Button>
        </form>
        {notes.length === 0 ? (
          <p className="text-sm text-muted-foreground">هنوز یادداشتی سنجاق نکرده‌اید.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {notes.map((n) => (
              <div key={n.id} className="desk-note group" style={toneVar(n.tone)}>
                <p className="whitespace-pre-wrap ps-6">{n.text}</p>
                <button
                  type="button"
                  aria-label="حذف یادداشت"
                  onClick={() => saveNotes(notes.filter((x) => x.id !== n.id))}
                  className="absolute start-2 top-2 rounded-lg p-1 text-muted-foreground opacity-60 transition hover:bg-white hover:text-destructive hover:opacity-100"
                >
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
  if (tasks.length === 0) return empty ? <p className="rounded-2xl bg-secondary/60 p-4 text-center text-sm text-muted-foreground">{empty}</p> : null;
  return (
    <ul className="space-y-2">
      {tasks.map((t) => {
        const pr = priorityStyle[t.priority] ?? priorityStyle["normal"]!;
        return (
          <li key={t.id} className={`desk-task ${t.done ? "opacity-60" : ""}`}>
            <button
              type="button"
              onClick={() => onToggle(t)}
              aria-label={t.done ? "بازگردانی کار" : "انجام شد"}
              className={t.done ? "text-desk-emerald" : "text-muted-foreground transition hover:text-desk-emerald"}
            >
              {t.done ? <CheckCircle2 className="size-5" /> : <Circle className="size-5" />}
            </button>
            <div className="min-w-0 flex-1">
              <p className={`text-[13px] font-medium ${t.done ? "line-through" : ""}`}>{t.title}</p>
              <p className="text-[10.5px] text-muted-foreground">
                {showFrom ? (t.created_by === me ? "ثبت توسط خودم" : `از طرف ${nameOf(t.created_by)}`) : `برای ${nameOf(t.assignee_id)}`}
                {t.due_date && ` · مهلت ${new Intl.DateTimeFormat("fa-IR-u-ca-persian", { day: "numeric", month: "long" }).format(new Date(t.due_date))}`}
              </p>
            </div>
            <span className="desk-priority" style={toneVar(pr.tone)}>{pr.label}</span>
            {(t.created_by === me || isAdmin) && (
              <button type="button" onClick={() => onRemove(t)} aria-label="حذف کار" className="text-muted-foreground transition hover:text-destructive">
                <Trash2 className="size-4" />
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
