/**
 * حالت نمایشی (دمو) — فقط برای پیش‌نمایش محلی/توسعه.
 *
 * وقتی متغیر محیطی `VITE_PORTAL_DEMO=true` هنگام اجرای `vite dev` تنظیم شده باشد،
 * ورود با نام کاربری و رمز ثابت زیر سمت کلاینت انجام می‌شود و داده‌ها ساختگی‌اند.
 * در بیلد تولید (production) این حالت هرگز فعال نمی‌شود: هم فلگ باید روشن باشد و هم
 * محیط توسعه (`import.meta.env.DEV`) برقرار باشد. منطق ورود واقعی و سرور دست نخورده‌اند.
 */

export const DEMO_USERNAME = "demo";
export const DEMO_PASSWORD = "demo1234";
export const DEMO_USER_ID = "demo-user-0001";
export const DEMO_USER_EMAIL = "demo@preview.local";
export const DEMO_DISPLAY_NAME = "کاربر دمو (پیش‌نمایش)";
export const DEMO_ACCESS_TOKEN = "demo-preview-token";

const DEMO_STORAGE_KEY = "portal-demo-session";

export const isDemoModeEnabled: boolean =
  import.meta.env.DEV === true && import.meta.env.VITE_PORTAL_DEMO === "true";

function storage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

/** نشست دمو فقط وقتی فعال است که کاربر با اعتبار دمو وارد شده باشد. */
export function hasDemoSession(): boolean {
  if (!isDemoModeEnabled) return false;
  try {
    return storage()?.getItem(DEMO_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function startDemoSession(): void {
  if (!isDemoModeEnabled) throw new Error("حالت دمو فعال نیست.");
  const store = storage();
  if (!store) throw new Error("برای ورود دمو، ذخیره‌سازی مرورگر باید فعال باشد.");
  store.setItem(DEMO_STORAGE_KEY, "1");
}

export function clearDemoSession(): void {
  try {
    storage()?.removeItem(DEMO_STORAGE_KEY);
  } catch {
    /* نادیده‌گرفتن خطای ذخیره‌سازی محلی */
  }
}

export function isDemoCredential(identifier: string, password: string): boolean {
  return (
    isDemoModeEnabled &&
    identifier.trim().toLowerCase() === DEMO_USERNAME &&
    password === DEMO_PASSWORD
  );
}
