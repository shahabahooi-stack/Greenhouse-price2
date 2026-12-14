export const appRoles = ["admin", "sales", "engineering", "factory", "procurement", "accountant", "marketing", "viewer"] as const;

export type AppRole = (typeof appRoles)[number];
export type PortalModule =
  | "account"
  | "workdesk"
  | "dashboard"
  | "calculator"
  | "projects"
  | "activity"
  | "pricing"
  | "users"
  | "logistics"
  | "finance"
  | "site-logs"
  | "ledger"
  | "suppliers"
  | "letters"
  | "attendance";

export const portalModules = [
  "workdesk",
  "dashboard",
  "calculator",
  "projects",
  "activity",
  "pricing",
  "users",
  "logistics",
  "site-logs",
  "ledger",
  "suppliers",
  "attendance",
] as const;

export type AccessModule = (typeof portalModules)[number];
export type ModulePermissions = Record<AccessModule, boolean>;
export type RecordActionPermissions = { edit: boolean; delete: boolean };
export type RecordPermissions = Record<AccessModule, RecordActionPermissions>;

export function isAccessModule(value: string): value is AccessModule {
  return portalModules.some((module) => module === value);
}

export const moduleLabels: Record<AccessModule, string> = {
  workdesk: "میز کار من",
  dashboard: "داشبورد و گزارش‌ها",
  calculator: "متره و محاسبات",
  projects: "پروژه‌ها و کارفرمایان",
  activity: "ممیزی و رصد فعالیت‌ها",
  pricing: "مدیریت قیمت‌های پایه",
  users: "کاربران و پرسنل",
  logistics: "لجستیک و بارگیری",
  "site-logs": "گزارش روزانهٔ کارگاه",
  ledger: "مالی و حسابداری شرکت",
  suppliers: "تأمین‌کنندگان و استعلام",
  attendance: "حضور و غیاب و مرخصی",
};

export const roleLabels: Record<AppRole, string> = {
  admin: "مدیر ارشد",
  sales: "فروش",
  engineering: "فنی و مهندسی",
  factory: "کارخانه",
  procurement: "تدارکات",
  accountant: "حسابدار",
  marketing: "تولید محتوا و تبلیغات",
  viewer: "ناظر",
};

const moduleAccess: Record<PortalModule, readonly AppRole[]> = {
  account: appRoles,
  workdesk: appRoles,
  dashboard: appRoles,
  calculator: ["admin", "sales", "engineering", "factory", "procurement"],
  projects: appRoles,
  activity: ["admin"],
  pricing: ["admin"],
  users: ["admin"],
  logistics: ["admin", "engineering", "factory", "procurement"],
  finance: ["admin", "accountant", "sales", "procurement"],
  "site-logs": ["admin", "sales", "engineering", "factory"],
  ledger: ["admin", "accountant", "sales", "procurement"],
  suppliers: ["admin", "procurement", "engineering", "sales"],
  letters: appRoles,
  attendance: appRoles,
};

export function defaultRecordPermissions(): RecordPermissions {
  return Object.fromEntries(
    portalModules.map((module) => [module, { edit: false, delete: false }]),
  ) as RecordPermissions;
}

export function canManageRecord(
  role: AppRole | null,
  module: AccessModule,
  modulePermissions: ModulePermissions | undefined,
  recordPermissions: RecordPermissions | undefined,
  action: keyof RecordActionPermissions,
): boolean {
  if (role === "admin") return true;
  return Boolean(
    canAccessModuleForUser(role, module, modulePermissions) &&
      recordPermissions?.[module]?.[action],
  );
}

export function canAccessModule(role: AppRole | null, module: PortalModule): boolean {
  return role !== null && moduleAccess[module].includes(role);
}

export function defaultModulePermissions(role: AppRole | null): ModulePermissions {
  const permissions = {} as ModulePermissions;
  for (const module of portalModules) {
    permissions[module] = role !== null && moduleAccess[module].includes(role);
  }
  return permissions;
}

export function canAccessModuleForUser(
  role: AppRole | null,
  module: PortalModule,
  permissions?: ModulePermissions,
): boolean {
  // حساب کاربری بخش شخصی هر کاربر است و به سهمیهٔ دسترسی ماژول‌ها وابسته نیست.
  if (module === "account") return role !== null;
  if (role === null) return false;
  if (role === "admin") return true;
  if (module === "letters") return true;
  // دسترسی ذخیره‌شده برای هر کاربر بر پیش‌فرض نقش سازمانی اولویت دارد؛ مدیر می‌تواند
  // به هر نقشی هر بخشی را بدهد یا از آن بگیرد.
  const permissionModule = module === "finance" ? "ledger" : module;
  const stored = permissions?.[permissionModule];
  if (typeof stored === "boolean") return stored;
  return canAccessModule(role, module);
}

export function normalizeModulePermissions(
  role: AppRole | null,
  permissions: Partial<ModulePermissions>,
): ModulePermissions {
  const normalized = defaultModulePermissions(role);
  // مدیر ارشد همیشه همهٔ بخش‌ها را دارد و حساب بدون نقش هیچ دسترسی ندارد.
  if (role === "admin" || role === null) return normalized;
  for (const module of portalModules) {
    const explicit = permissions[module];
    if (typeof explicit === "boolean") normalized[module] = explicit;
  }
  return normalized;
}
