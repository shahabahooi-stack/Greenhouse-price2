import { useCallback, useEffect, useState } from "react";
import { FilePlus2, Printer, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import letterhead from "@/assets/proforma/letterhead.png.asset.json";
import footer from "@/assets/proforma/footer.png.asset.json";
import watermark from "@/assets/proforma/watermark.jpg.asset.json";
import signature from "@/assets/proforma/signature.png.asset.json";
import type { PortalAuth } from "./auth-context";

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
  created_by: string;
  updated_at: string;
};

type Draft = Omit<Letter, "id" | "letter_number" | "created_by" | "updated_at">;

const today = () => new Intl.DateTimeFormat("fa-IR-u-ca-persian", { dateStyle: "short" }).format(new Date());
const emptyDraft = (auth: PortalAuth): Draft => ({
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
  const [selected, setSelected] = useState<Letter | null>(null);
  const [draft, setDraft] = useState<Draft>(() => emptyDraft(auth));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("official_letters")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) setMessage("بارگیری نامه‌ها ناموفق بود.");
    else setLetters(data as Letter[]);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const canEdit = !selected || selected.created_by === auth.userId || auth.role === "admin";
  const set = (key: keyof Draft, value: string) => setDraft((d) => ({ ...d, [key]: value }));

  const open = (letter: Letter) => {
    setSelected(letter);
    const { id: _i, letter_number: _n, created_by: _c, updated_at: _u, ...rest } = letter;
    setDraft(rest);
    setMessage("");
  };

  const startNew = () => {
    setSelected(null);
    setDraft(emptyDraft(auth));
    setMessage("");
  };

  const save = async () => {
    if (!draft.subject.trim() || !draft.recipient.trim()) {
      setMessage("گیرنده و موضوع نامه را وارد کنید.");
      return;
    }
    setBusy(true);
    const result = selected
      ? await supabase
          .from("official_letters")
          .update({ ...draft, updated_at: new Date().toISOString() })
          .eq("id", selected.id)
          .select()
          .single()
      : await supabase.from("official_letters").insert({ ...draft, created_by: auth.userId }).select().single();
    setBusy(false);
    if (result.error) {
      setMessage("ذخیره نامه ناموفق بود.");
      return;
    }
    setSelected(result.data as Letter);
    setMessage(`نامه شماره ${(result.data as Letter).letter_number} در سامانه ذخیره شد.`);
    void load();
  };

  const remove = async () => {
    if (!selected || !window.confirm("این نامه حذف شود؟")) return;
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

  return (
    <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)]" dir="rtl">
      <aside className="space-y-3 rounded-xl border bg-card p-3 print:hidden">
        <Button className="w-full" onClick={startNew}>
          <FilePlus2 className="size-4" /> نامهٔ جدید
        </Button>
        <p className="text-xs font-bold text-muted-foreground">نامه‌های ذخیره‌شده</p>
        <ul className="max-h-[70vh] space-y-1 overflow-auto">
          {letters.length === 0 && <li className="text-xs text-muted-foreground">هنوز نامه‌ای ثبت نشده.</li>}
          {letters.map((l) => (
            <li key={l.id}>
              <button
                onClick={() => open(l)}
                className={`w-full rounded-lg border p-2 text-right text-xs transition hover:bg-muted ${selected?.id === l.id ? "border-primary bg-muted" : ""}`}
              >
                <span className="block font-bold">{l.subject || "بدون موضوع"}</span>
                <span className="text-muted-foreground">
                  {l.letter_number} · {l.letter_date} · {l.recipient}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <section className="space-y-4">
        <div className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-2 print:hidden">
          <label className="text-xs">گیرنده<Input value={draft.recipient} disabled={!canEdit} onChange={(e) => set("recipient", e.target.value)} placeholder="جناب آقای ... / شرکت ..." /></label>
          <label className="text-xs">موضوع<Input value={draft.subject} disabled={!canEdit} onChange={(e) => set("subject", e.target.value)} /></label>
          <label className="text-xs">تاریخ<Input value={draft.letter_date} disabled={!canEdit} onChange={(e) => set("letter_date", e.target.value)} /></label>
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
            {selected && canEdit && (
              <Button variant="outline" onClick={() => void remove()}>
                <Trash2 className="size-4" /> حذف
              </Button>
            )}
          </div>
          {message && <p className="text-xs text-primary sm:col-span-2">{message}</p>}
        </div>

        <div className="overflow-auto">
          <article className="letter-page invoice-page">
            <img className="invoice-letterhead" src={letterhead.url} alt="کیان کشت یاران توس" />
            <img className="invoice-watermark" src={watermark.url} alt="" />
            <div className="letter-body">
              <div className="letter-meta">
                <p>شماره: {selected?.letter_number ?? "—"}</p>
                <p>تاریخ: {draft.letter_date}</p>
                <p>پیوست: {draft.attachments}</p>
              </div>
              <p className="letter-recipient">{draft.recipient}</p>
              <p className="letter-subject">موضوع: {draft.subject}</p>
              <div className="letter-text">{draft.body}</div>
              <div className="letter-sign">
                <img src={signature.url} alt={`امضای ${draft.signer_name}`} />
                <p>{draft.signer_title}</p>
              </div>
            </div>
            <img className="invoice-footer" src={footer.url} alt="اطلاعات تماس شرکت" />
          </article>
        </div>
      </section>
    </div>
  );
}
