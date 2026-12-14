import { describe, expect, it } from "vitest";
import {
  appRoles,
  canAccessModule,
  canAccessModuleForUser,
  normalizeModulePermissions,
  portalModules,
} from "./roles";

describe("portal role access", () => {
  it("defines the assigned portal roles", () => {
    expect(appRoles).toEqual([
      "admin",
      "sales",
      "engineering",
      "factory",
      "procurement",
      "accountant",
      "marketing",
      "viewer",
    ]);
  });

  it("reserves audit, pricing, and user administration for admins by default", () => {
    for (const role of appRoles) {
      expect(canAccessModule(role, "dashboard")).toBe(true);
      expect(canAccessModule(role, "calculator")).toBe(
        !["accountant", "marketing", "viewer"].includes(role),
      );
      expect(canAccessModule(role, "projects")).toBe(true);
      expect(canAccessModule(role, "activity")).toBe(role === "admin");
      expect(canAccessModule(role, "pricing")).toBe(role === "admin");
      expect(canAccessModule(role, "users")).toBe(role === "admin");
      expect(canAccessModule(role, "logistics")).toBe(
        ["admin", "engineering", "factory", "procurement"].includes(role),
      );
      expect(canAccessModule(role, "finance")).toBe(
        ["admin", "accountant", "sales", "procurement"].includes(role),
      );
      expect(canAccessModule(role, "site-logs")).toBe(
        ["admin", "sales", "engineering", "factory"].includes(role),
      );
    }
    expect(canAccessModule(null, "dashboard")).toBe(false);
  });
});

describe("accountant role", () => {
  it("opens the project ledger but not calculator or pricing", () => {
    expect(canAccessModule("accountant", "ledger")).toBe(true);
    expect(canAccessModule("accountant", "calculator")).toBe(false);
    expect(canAccessModule("accountant", "pricing")).toBe(false);
  });
});

describe("per-user permission overrides", () => {
  it("lets an explicit grant exceed the role defaults", () => {
    const permissions = normalizeModulePermissions("sales", { users: true, pricing: true });
    expect(permissions.users).toBe(true);
    expect(permissions.pricing).toBe(true);
    expect(canAccessModuleForUser("sales", "users", permissions)).toBe(true);
    expect(canAccessModuleForUser("sales", "pricing", permissions)).toBe(true);
    expect(canAccessModuleForUser("sales", "activity", permissions)).toBe(false);
  });

  it("keeps the role defaults for sections the admin did not touch", () => {
    const permissions = normalizeModulePermissions("sales", { projects: true });
    expect(permissions.projects).toBe(true);
    expect(permissions.calculator).toBe(true);
    expect(permissions.users).toBe(false);
    expect(portalModules.every((module) => typeof permissions[module] === "boolean")).toBe(true);
  });

  it("lets an explicit denial revoke a role default", () => {
    const permissions = normalizeModulePermissions("sales", { calculator: false });
    expect(canAccessModuleForUser("sales", "calculator", permissions)).toBe(false);
  });

  it("preserves full access for the senior administrator", () => {
    const permissions = normalizeModulePermissions("admin", { users: false });
    for (const module of portalModules) expect(permissions[module]).toBe(true);
  });

  it("grants nothing to an account without a role", () => {
    const permissions = normalizeModulePermissions(null, { users: true });
    expect(canAccessModuleForUser(null, "users", permissions)).toBe(false);
  });
});

describe("work desk", () => {
  it("is available to every role including marketing", () => {
    for (const role of appRoles) expect(canAccessModule(role, "workdesk")).toBe(true);
  });
  it("keeps marketing out of finance and pricing", () => {
    expect(canAccessModule("marketing", "ledger")).toBe(false);
    expect(canAccessModule("marketing", "pricing")).toBe(false);
  });
});
