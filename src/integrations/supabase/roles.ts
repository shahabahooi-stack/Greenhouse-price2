export const appRoles = ["admin", "sales", "engineering", "factory", "procurement", "accountant"] as const;

export type AppRole = (typeof appRoles)[number];
export type PortalModule =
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
  | "suppliers";

export const roleLabels: Record<AppRole, string> = {
  admin: "مدیر ارشد",
  sales: "فروش",
  engineering: "فنی و مهندسی",
  factory: "کارخانه",
  procurement: "تدارکات",
  accountant: "حسابدار",
};

const moduleAccess: Record<PortalModule, readonly AppRole[]> = {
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
};

export function canAccessModule(role: AppRole | null, module: PortalModule): boolean {
  return role !== null && moduleAccess[module].includes(role);
}
