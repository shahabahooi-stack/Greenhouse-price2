import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
import { createPortal } from "react-dom";
import { FilePlus2, Printer, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FaDateInput } from "@/components/ui/fa-date-input";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { formatPersianDate, parsePersianDate, todayIsoDate } from "@/lib/erp-operations";
import letterhead from "@/assets/proforma/letterhead.png.asset.json";
import footer from "@/assets/proforma/footer.png.asset.json";
import watermark from "@/assets/proforma/watermark.jpg.asset.json";
import signature from "@/assets/proforma/signature.png.asset.json";
import type { PortalAuth } from "./auth-context";
import { canManageRecord } from "@/integrations/supabase/roles";

type Letter = {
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
  updated_at: string;
};

type ProjectRef = { id: string; name: string; customer_name: string };

type Draft = Omit<Letter, "id" | "created_by" | "updated_at">;

const LETTER_PREFIX = "KKY-1400-";

/** شماره بعدی نامه بر اساس شماره‌های ثبت‌شده با همان پیشوند؛ اولین نامه KKY-1400-1001 است. */
const nextLetterNumber = (letters: Letter[]) => {
  const used = letters
    .map((l) => l.letter_number)
    .filter((n) => n.startsWith(LETTER_PREFIX))
    .map((n) => Number(n.slice(LETTER_PREFIX.length).replace(/[^\d]/g, "")))
    .filter((n) => Number.isFinite(n) && n > 0);
  const last = used.length ? Math.max(...used) : 1000;
  return `${LETTER_PREFIX}${last + 1}`;
};

const today = todayIsoDate;
const faNum = (value: number) => value.toLocaleString("fa-IR");
const pickerDate = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : (parsePersianDate(value) ?? "");
const displayDate = (value: string) => {
  const iso = pickerDate(value);
  return iso ? formatPersianDate(iso) : value || "—";
};

/** ارتفاع ناحیهٔ متن دریک صفحهٔ A4 (1123px منهای سربرگ 148px، پدینگ بالا 10px و پدینگ پایین 140px) */
const PAGE_CONTENT_HEIGHT = 825;
const SIGN_FALLBACK_HEIGHT = 130;

type PageSlice = { line: string; height: number }[];

/** متن را بر اساس ارتفاع واقعی خطوط بین صفحات تقسیم می‌کند. */
const paginateLetter = (
  lines: string[],
  heights: number[],
  firstHeader: number,
  contHeader: number,
  signHeight: number,
): PageSlice[] => {
  const pages: PageSlice[] = [[]];
  let used = firstHeader;
  const capacity = PAGE_CONTENT_HEIGHT;
  for (let i = 0; i < lines.length; i += 1) {
    const height = heights[i] ?? 29;
    let current = pages[pages.length - 1]!;
    if (current.length > 0 && used + height > capacity) {
      pages.push([]);
      current = pages[pages.length - 1]!;
      used = contHeader;
    }
    current.push({ line: lines[i] ?? "", height });
    used += height;
  }
  // امضا باید در انتهای صفحهٔ آخر جا شود؛ در صورت نیاز چند خط آخر به صفحهٔ تازه می‌روند.
  const last = pages[pages.length - 1];
  if (last && used + signHeight > capacity) {
    const moved: PageSlice = [];
    while (last.length > 1 && used + signHeight > capacity) {
      const item = last.pop();
      if (!item) break;
      moved.unshift(item);
      used -= item.height;
    }
    pages.push(moved);
  }
  return pages;
};
const emptyDraft = (auth: PortalAuth): Draft => ({
  letter_number: "",
  project_id: null,
  letter_date: today(),
  recipient: "",
  subject: "",
  body: "با سلام و احترام\n\n",
  attachments: "ندارد",
  signer_name: auth.displayName,
  signer_title: "",
});

export function OfficialLettersModule({ auth }: { auth: PortalAuth }) {
  const [letters, setLetters] = useState<Letter[]>([]);
  const [projects, setProjects] = useState<ProjectRef[]>([]);
  const [groupByProject, setGroupByProject] = useState(false);
  const [selected, setSelected] = useState<Letter | null>(null);
  const [draft, setDraft] = useState<Draft>(() => emptyDraft(auth));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [printHost, setPrintHost] = useState<HTMLElement | null>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const [metrics, setMetrics] = useState({
    firstHeader: 176,
    contHeader: 46,
    sign: SIGN_FALLBACK_HEIGHT,
    heights: [] as number[],
  });

  useEffect(() => {
    const host = document.createElement("div");
    host.className = "letter-print-root";
    document.body.appendChild(host);
    setPrintHost(host);
    return () => {
      host.remove();
      setPrintHost(null);
    };
  }, []);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("official_letters")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) setMessage("بارگیری نامه‌ها ناموفق بود.");
    else setLetters(data as unknown as Letter[]);
  }, []);

  useEffect(() => {
    void load();
    void supabase
      .from("projects")
      .select("id, name, customer_name")
      .order("updated_at", { ascending: false })
      .then(({ data }) => setProjects((data ?? []) as ProjectRef[]));
  }, [load]);

  const groups = useMemo(() => {
    const map = new Map<string, Letter[]>();
    for (const l of letters) {
      const key = (l.project_id ? projects.find((p) => p.id === l.project_id)?.name : "") || "بدون پروژه";
      map.set(key, [...(map.get(key) ?? []), l]);
    }
    return [...map.entries()];
  }, [letters, projects]);

  const lines = useMemo(() => draft.body.replace(/\r\n/g, "\n").split("\n"), [draft.body]);

  useIsomorphicLayoutEffect(() => {
    const root = measureRef.current;
    if (!root) return;
    const pick = (name: string) => root.querySelector<HTMLElement>(`[data-measure="${name}"]`);
    const heights = [...root.querySelectorAll<HTMLElement>('[data-measure="line"]')].map((el) => el.offsetHeight);
    setMetrics({
      // margin-bottom موضوع در سربرگ صفحهٔ اول و حاشیهٔ زیر سربرگ ادامهٔ نامه هم حساب می‌شود.
      firstHeader: (pick("first-header")?.offsetHeight ?? 162) + 14,
      contHeader: (pick("cont-header")?.offsetHeight ?? 34) + 12,
      sign: (pick("sign")?.offsetHeight ?? SIGN_FALLBACK_HEIGHT) + 24,
      heights,
    });
  }, [lines, draft.letter_number, draft.letter_date, draft.recipient, draft.subject, draft.attachments, draft.signer_name, draft.signer_title]);

  const pages = useMemo(
    () => paginateLetter(lines, metrics.heights, metrics.firstHeader, metrics.contHeader, metrics.sign),
    [lines, metrics],
  );

  const canEditRecord = canManageRecord(
    auth.role,
    "workdesk",
    auth.permissions,
    auth.recordPermissions,
    "edit",
  );
  const canDeleteRecord = canManageRecord(
    auth.role,
    "workdesk",
    auth.permissions,
    auth.recordPermissions,
    "delete",
  );
  const canEdit = !selected || canEditRecord;
  const set = (key: keyof Draft, value: string) => setDraft((d) => ({ ...d, [key]: value }));

  const open = (letter: Letter) => {
    setSelected(letter);
    const { id: _i, created_by: _c, updated_at: _u, ...rest } = letter;
    setDraft({ ...rest, letter_date: pickerDate(rest.letter_date) });
    setMessage("");
  };

  const startNew = () => {
    setSelected(null);
    setDraft({ ...emptyDraft(auth), letter_number: nextLetterNumber(letters) });
    setMessage("");
  };

  const save = async () => {
    if (selected && !canEditRecord) return;
    if (!draft.subject.trim() || !draft.recipient.trim()) {
      setMessage("گیرنده و موضوع نامه را وارد کنید.");
      return;
    }
    if (!pickerDate(draft.letter_date)) {
      setMessage("تاریخ نامه را از تقویم انتخاب کنید.");
      return;
    }
    setBusy(true);
    let note = "";
    const { letter_number: rawNumber, ...fields } = draft;
    const number = rawNumber.trim();
    const numbered = number ? { ...fields, letter_number: number } : fields;
    let result = selected
      ? await supabase
          .from("official_letters")
          .update({ ...numbered, updated_at: new Date().toISOString() } as never)
          .eq("id", selected.id)
          .select()
          .single()
      : await supabase
          .from("official_letters")
          .insert({ ...numbered, created_by: auth.userId } as never)
          .select()
          .single();
    if (!selected && result.error && /project_id/i.test(result.error.message ?? "")) {
      const { project_id: _p, ...legacy } = fields;
      result = await supabase
        .from("official_letters")
        .insert({ ...legacy, ...(number ? { letter_number: number } : {}), created_by: auth.userId })
        .select()
        .single();
      if (!result.error) note = " (ستون پروژه در دیتابیس ساخته نشده است)";
    }
    setBusy(false);
    if (result.error) {
      setMessage("ذخیره نامه ناموفق بود.");
      return;
    }
    setSelected(result.data as unknown as Letter);
    setMessage(`نامه شماره ${(result.data as unknown as Letter).letter_number} در سامانه ذخیره شد.${note}`);
    void load();
  };

  const remove = async () => {
    if (!selected || !canDeleteRecord || !window.confirm("این نامه حذف شود؟")) return;
    const { error } = await supabase.from("official_letters").delete().eq("id", selected.id);
    if (error) return setMessage("حذف نامه ناموفق بود.");
    startNew();
    void load();
  };

  const print = () => {
    document.body.classList.add("print-letter");
    window.print();
    setTimeout(() => document.body.classList.remove("print-letter"), 500);
  };

  const renderLetter = (l: Letter) => (
    <li key={l.id}>
      <button
        onClick={() => open(l)}
        className={`w-full rounded-lg border p-2 text-right text-xs transition hover:bg-muted ${selected?.id === l.id ? "border-primary bg-muted" : ""}`}
      >
        <span className="block font-bold">{l.subject || "بدون موضوع"}</span>
        <span className="text-muted-foreground">
          {l.letter_number} · {displayDate(l.letter_date)} · {l.recipient}
        </span>
      </button>
    </li>
  );

  const renderPage = (page: PageSlice, index: number) => {
    const isFirst = index === 0;
    const isLast = index === pages.length - 1;
    return (
      <article className="letter-page invoice-page" key={`letter-page-${index}`}>
        <img className="invoice-letterhead" src={letterhead.url} alt="کیان کشت یاران توس" />
        <img className="invoice-watermark" src={watermark.url} alt="" />
        <div className="letter-body">
          {isFirst ? (
            <>
              <div className="letter-meta">
                <p>شماره: {draft.letter_number || "—"}</p>
                <p>تاریخ: {displayDate(draft.letter_date)}</p>
                <p>پیوست: {draft.attachments}</p>
              </div>
              <p className="letter-recipient">{draft.recipient}</p>
              <p className="letter-subject">موضوع: {draft.subject}</p>
            </>
          ) : (
            <div className="letter-cont">
              <span>ادامهٔ نامه شماره {draft.letter_number || "—"}</span>
              <span>تاریخ: {displayDate(draft.letter_date)}</span>
            </div>
          )}
          <div className="letter-text">
            {page.map((item, i) => (
              <div className="letter-line" key={`line-${index}-${i}`}>
                {item.line || "\u00a0"}
              </div>
            ))}
          </div>
          {isLast && (
            <div className="letter-sign">
              <img src={signature.url} alt={`امضای ${draft.signer_name}`} />
              {draft.signer_name && <p className="letter-sign-name">{draft.signer_name}</p>}
              <p>{draft.signer_title || "مدیرعامل"}</p>
            </div>
          )}
        </div>
        <img className="invoice-footer" src={footer.url} alt="اطلاعات تماس شرکت" />
        {pages.length > 1 && (
          <p className="letter-page-no">
            صفحهٔ {faNum(index + 1)} از {faNum(pages.length)}
          </p>
        )}
      </article>
    );
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)]" dir="rtl">
      <aside className="space-y-3 rounded-xl border bg-card p-3 print:hidden">
        <Button className="w-full" onClick={startNew}>
          <FilePlus2 className="size-4" /> نامهٔ جدید
        </Button>
        <label className="flex items-center gap-2 rounded-lg border p-2 text-xs">
          <input
            type="checkbox"
            className="size-4 accent-primary"
            checked={groupByProject}
            onChange={(e) => setGroupByProject(e.target.checked)}
          />
          دسته‌بندی نامه‌ها بر اساس پروژه و موضوع
        </label>
        {letters.length === 0 && <p className="text-xs text-muted-foreground">هنوز نامه‌ای ثبت نشده.</p>}
        {groupByProject ? (
          <div className="max-h-[70vh] space-y-3 overflow-auto">
            {groups.map(([name, items]) => (
              <div key={name}>
                <p className="mb-1 rounded bg-muted px-2 py-1 text-[11px] font-bold">
                  {name} ({items.length})
                </p>
                <ul className="space-y-1">{items.map(renderLetter)}</ul>
              </div>
            ))}
          </div>
        ) : (
          <ul className="max-h-[70vh] space-y-1 overflow-auto">{letters.map(renderLetter)}</ul>
        )}
      </aside>

      <section className="space-y-4">
        <div className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-2 print:hidden">
          <label className="text-xs">
            شماره نامه
            <Input
              value={draft.letter_number}
              disabled={!canEdit}
              onChange={(e) => set("letter_number", e.target.value)}
              placeholder={`${LETTER_PREFIX}1001`}
            />
          </label>
          <label className="text-xs">
            تاریخ
            <FaDateInput
              value={draft.letter_date}
              disabled={!canEdit}
              onChange={(value) => set("letter_date", value)}
              ariaLabel="تاریخ نامه"
            />
          </label>
          <label className="text-xs">گیرنده<Input value={draft.recipient} disabled={!canEdit} onChange={(e) => set("recipient", e.target.value)} placeholder="جناب آقای ... / شرکت ..." /></label>
          <label className="text-xs">موضوع<Input value={draft.subject} disabled={!canEdit} onChange={(e) => set("subject", e.target.value)} /></label>
          <label className="text-xs sm:col-span-2">
            پروژه (برای دسته‌بندی نامه)
            <select
              value={draft.project_id ?? ""}
              disabled={!canEdit}
              onChange={(e) => setDraft((d) => ({ ...d, project_id: e.target.value || null }))}
              className="h-10 w-full rounded-md border border-input bg-background px-3"
            >
              <option value="">بدون پروژه</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {p.customer_name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs">پیوست<Input value={draft.attachments} disabled={!canEdit} onChange={(e) => set("attachments", e.target.value)} /></label>
          <label className="text-xs">نام امضاکننده<Input value={draft.signer_name} disabled={!canEdit} onChange={(e) => set("signer_name", e.target.value)} /></label>
          <label className="text-xs">سمت امضاکننده<Input value={draft.signer_title} disabled={!canEdit} onChange={(e) => set("signer_title", e.target.value)} placeholder="مدیرعامل" /></label>
          <label className="text-xs sm:col-span-2">متن نامه<Textarea rows={10} value={draft.body} disabled={!canEdit} onChange={(e) => set("body", e.target.value)} /></label>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            {canEdit && (
              <Button onClick={() => void save()} disabled={busy}>
                <Save className="size-4" /> {busy ? "در حال ذخیره…" : "ذخیره در سامانه"}
              </Button>
            )}
            <Button variant="outline" onClick={print}>
              <Printer className="size-4" /> چاپ / ذخیره PDF
            </Button>
            {selected && canDeleteRecord && (
              <Button variant="outline" onClick={() => void remove()}>
                <Trash2 className="size-4" /> حذف
              </Button>
            )}
          </div>
          {message && <p className="text-xs text-primary sm:col-span-2">{message}</p>}
        </div>

        <div className="space-y-6 overflow-auto">
          {pages.map(renderPage)}
        </div>

        <div className="letter-measure" ref={measureRef} aria-hidden="true">
          <div className="letter-body">
            <div data-measure="first-header">
              <div className="letter-meta">
                <p>شماره: {draft.letter_number || "—"}</p>
                <p>تاریخ: {draft.letter_date}</p>
                <p>پیوست: {draft.attachments}</p>
              </div>
              <p className="letter-recipient">{draft.recipient}</p>
              <p className="letter-subject">موضوع: {draft.subject}</p>
            </div>
            <div className="letter-cont" data-measure="cont-header">
              <span>ادامهٔ نامه شماره {draft.letter_number || "—"}</span>
              <span>تاریخ: {draft.letter_date}</span>
            </div>
            <div className="letter-text">
              {lines.map((line, i) => (
                <div className="letter-line" data-measure="line" key={`measure-${i}`}>
                  {line || "\u00a0"}
                </div>
              ))}
            </div>
            <div className="letter-sign" data-measure="sign">
              <img src={signature.url} alt="" />
              {draft.signer_name && <p className="letter-sign-name">{draft.signer_name}</p>}
              <p>{draft.signer_title || "مدیرعامل"}</p>
            </div>
          </div>
        </div>
      </section>

      {printHost &&
        createPortal(<div className="letter-print-pages">{pages.map(renderPage)}</div>, printHost)}
    </div>
  );
}
