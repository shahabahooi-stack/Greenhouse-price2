/**
 * جملهٔ روزانهٔ صفحهٔ اول: در طول یک روز ثابت می‌ماند و روز بعد با جملهٔ دیگری جایگزین می‌شود.
 * انتخاب جمله بر اساس تاریخ شمسی امروز انجام می‌شود تا برای همهٔ بازدیدکنندگان یکسان باشد.
 */
export const DAILY_QUOTES: readonly string[] = [
  "هر بذر، وعده‌ای است که با آب و نور و صبر به ثمر می‌نشیند.",
  "گلخانه یعنی ساختن بهاری که به فصل‌ها وابسته نیست.",
  "زمین خسته نمی‌شود؛ این ما هستیم که اگر خوب مراقبت کنیم، خسته‌اش نمی‌کنیم.",
  "هر برگ تازه، گواهی است بر اینکه مراقبت درست، همیشه نتیجه می‌دهد.",
  "کار دقیق امروز، محصول مطمئن فرداست.",
  "نور خورشید رایگان است؛ هنر ما، رساندن درست آن به هر بوته است.",
  "آب، اگر به اندازه و به وقت برسد، معجزه می‌کند.",
  "گلخانه خوب، جایی است که گیاه در آن احساس خانه می‌کند.",
  "از یک دانهٔ کوچک، با دانش و حوصله، باغی ساخته می‌شود.",
  "کیفیت محصول از روز انتخاب بذر شروع می‌شود، نه از روز برداشت.",
  "هر متر مربع گلخانه، یک قدم به سوی امنیت غذایی است.",
  "نگهبانان خاموش سبزینه‌ها، هر روز صبح زودتر از خورشید بیدار می‌شوند.",
  "رشد، عجله نمی‌شناسد؛ فقط مسیر درست می‌خواهد.",
  "دقت در مترهٔ امروز، اعتماد کارفرمای فرداست.",
];

const IRAN_TIME_ZONE = "Asia/Tehran";

/** تاریخ شمسی امروز به وقت ایران، به شکل «۱۴۰۵-۱۰-۹». */
export function todayKeyInIran(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    timeZone: IRAN_TIME_ZONE,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).format(now);
}

/**
 * جملهٔ امروز: شمارهٔ روز در چرخهٔ جمله‌ها (روز شمسی متوالی یک واحد جلو می‌رود).
 * در طول یک روز ثابت است و روز بعد جملهٔ دیگری انتخاب می‌شود.
 */
export function dailyQuote(now: Date = new Date()): string {
  if (DAILY_QUOTES.length === 0) return "";
  // شمارهٔ روز ژولیوسی بر اساس تاریخ شمسی امروز؛ با یک روز جلو رفتن دقیقاً یک واحد بیشتر می‌شود.
  const parts = new Intl.DateTimeFormat("en-CA-u-ca-persian", {
    timeZone: IRAN_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const valueOf = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  const dayNumber = valueOf("year") * 372 + valueOf("month") * 31 + valueOf("day");
  const index = ((dayNumber % DAILY_QUOTES.length) + DAILY_QUOTES.length) % DAILY_QUOTES.length;
  return DAILY_QUOTES[index] ?? DAILY_QUOTES[0] ?? "";
}
