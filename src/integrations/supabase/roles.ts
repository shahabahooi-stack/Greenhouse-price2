export const appRoles = ["admin", "sales", "engineering", "factory", "procurement"] as const;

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
  | "ledger";

export const roleLabels: Record<AppRole, string> = {
  admin: "مدیر ارشد",
  sales: "فروش",
  engineering: "فنی و مهندسی",
  factory: "کارخانه",
  procurement: "تدارکات",
};

const moduleAccess: Record<PortalModule, readonly AppRole[]> = {
  dashboard: appRoles,
  calculator: appRoles,
  projects: appRoles,
  activity: ["admin"],
  pricing: ["admin"],
  users: ["admin"],
  logistics: ["admin", "engineering", "factory", "procurement"],
  finance: ["admin", "sales"],
  "site-logs": ["admin", "sales", "engineering", "factory"],
  ledger: ["admin", "sales", "procurement"],
};

export function canAccessModule(role: AppRole | null, module: PortalModule): boolean {
  return role !== null && moduleAccess[module].includes(role);
}
