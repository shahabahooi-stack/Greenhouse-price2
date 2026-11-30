/**
 * Landing page copy. Everything here reflects modules and options that already
 * exist in the portal — edit text freely, but keep claims verifiable.
 */

/** Header links map to real section ids below. */
export const navLinks = [
  { label: "امکانات", href: "#features" },
  { label: "بخش‌های سامانه", href: "#modules" },
  { label: "روش کار", href: "#how" },
  { label: "اعتماد و شفافیت", href: "#trust" },
  { label: "دسترسی", href: "#access" },
] as const;

/** Four product facts drawn from the current configuration. */
export const capabilities = [
  {
    value: "۲",
    label: "نوع سازه",
    note: "اسپانیایی و ایرانی، هر کدام با مترهٔ مستقل",
  },
  {
    value: "۲",
    label: "نوع پوشش",
    note: "پلاستیک، یا پلاستیک با بدنهٔ پلی‌کربنات",
  },
  {
    value: "۸",
    label: "نقش سازمانی",
    note: "از فروش و مهندسی تا کارخانه و حسابداری",
  },
  {
    value: "۱",
    label: "منبع قیمت",
    note: "قیمت‌های پایه برای همهٔ کاربران همگام می‌شوند",
  },
] as const;

/** Portal modules, with the audience each one serves. */
export const modules = [
  {
    name: "متره و محاسبات",
    audience: "فنی و مهندسی، فروش",
    job: "مترهٔ اقلام بر پایهٔ ابعاد سازه و مرجع محاسبه، با هشدار برای موارد نامشخص",
  },
  {
    name: "پیش‌فاکتور رسمی",
    audience: "فروش",
    job: "سند A4 با سربرگ شرکت، آمادهٔ چاپ و با خروجی PDF",
  },
  {
    name: "مدیریت قیمت‌های پایه",
    audience: "مدیر ارشد",
    job: "ثبت قیمت‌ها با تاریخ به‌روزرسانی و اعمال یکسان برای همهٔ کاربران",
  },
  {
    name: "لجستیک و بارگیری",
    audience: "کارخانه، تدارکات",
    job: "برآورد وزن بار و تعداد سرویس بر پایهٔ مترهٔ جاری پروژه",
  },
  {
    name: "مالی و حسابداری",
    audience: "حسابدار، فروش",
    job: "قرارداد، پرداخت و دفتر مالی هر پروژه در یک جا",
  },
] as const;

export const otherModules =
  "همچنین: پروژه‌ها و کارفرمایان، میز کار، نامه‌های اداری، تأمین‌کنندگان و استعلام، گزارش روزانهٔ کارگاه، کاربران و ممیزی فعالیت‌ها.";

/** Transparency cards. */
export const trustPoints = [
  {
    title: "هر قیمت، با تاریخ",
    body: "قیمت‌های پایه تاریخ آخرین تغییر را همراه دارند و قیمت‌های قدیمی به‌عنوان «بدون تاریخ» علامت می‌خورند؛ پس برآورد قدیمی به‌جای قیمت روز فروخته نمی‌شود.",
  },
  {
    title: "دسترسی نقش‌محور",
    body: "هر نقش فقط بخش‌های مجاز خودش را می‌بیند. مدیریت قیمت، کاربران و ممیزی فعالیت‌ها در اختیار مدیر ارشد است.",
  },
  {
    title: "سند رسمی و قابل چاپ",
    body: "پیش‌فاکتور روی صفحهٔ A4 با سربرگ و مهر شرکت چاپ می‌شود و خروجی PDF هم دارد؛ همان سندی که به کارفرما تحویل می‌دهید.",
  },
] as const;

/** Device and delivery facts. */
export const deviceFacts = [
  { label: "برای شروع", value: "بدون نصب", note: "فقط با مرورگر وارد شوید" },
  { label: "سند رسمی", value: "A4", note: "چاپ و خروجی PDF" },
  { label: "روی دستگاه", value: "PWA", note: "میان‌بر روی صفحهٔ اصلی" },
  { label: "زبان", value: "فارسی", note: "راست‌چین و ارقام فارسی" },
] as const;

export const deviceChips = [
  "موبایل",
  "تبلت",
  "رایانهٔ رومیزی",
  "نصب روی صفحهٔ اصلی",
  "چاپ A4",
  "خروجی PDF",
] as const;

/** Three-step workflow. */
export const steps = [
  {
    title: "ابعاد را وارد کنید",
    body: "تعداد دهانه، عرض هر دهانه، طول، نوع سازه و پوشش. ابعاد نامعتبر اجازهٔ ادامه نمی‌دهند و خطای همان فیلد نشان داده می‌شود.",
  },
  {
    title: "متره و قیمت را ببینید",
    body: "اقلام به گروه‌های کاری تقسیم می‌شوند و مبلغ هر گروه همراه با مرجع محاسبه‌اش نمایش داده می‌شود.",
  },
  {
    title: "پیش‌فاکتور را صادر و پیگیری کنید",
    body: "سند رسمی چاپ می‌شود، در فهرست ارسال‌شده‌ها ثبت می‌شود و پیگیری تا نتیجه ادامه پیدا می‌کند.",
  },
] as const;

export const footerGroups = [
  {
    title: "سامانه",
    links: [
      { label: "متره و محاسبات", href: "#modules" },
      { label: "پیش‌فاکتور", href: "#modules" },
      { label: "لجستیک", href: "#modules" },
      { label: "مالی پروژه", href: "#modules" },
    ],
  },
  {
    title: "شرکت",
    links: [
      { label: "دربارهٔ سامانه", href: "#features" },
      { label: "روش کار", href: "#how" },
      { label: "اعتماد و شفافیت", href: "#trust" },
      { label: "تماس و استعلام", href: "#access" },
    ],
  },
] as const;
