import { describe, expect, it } from "vitest";
import {
  appRoles,
  canAccessModule,
  canManageRecord,
  defaultRecordPermissions,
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

  it("reserves audit, pricing, and user administration for admins", () => {
    for (const role of appRoles) {
      expect(canAccessModule(role, "dashboard")).toBe(true);
       expect(canAccessModule(role, "calculator")).toBe(
         ["admin", "sales", "engineering", "factory", "procurement"].includes(role),
       );
      expect(canAccessModule(role, "projects")).toBe(true);
      expect(canAccessModule(role, "attendance")).toBe(true);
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

import { canAccessModule as can2 } from "./roles";
describe("accountant role", () => {
  it("opens the project ledger but not calculator or pricing", () => {
    expect(can2("accountant", "ledger")).toBe(true);
    expect(can2("accountant", "calculator")).toBe(false);
    expect(can2("accountant", "pricing")).toBe(false);
  });
});

describe("partial personnel permission updates", () => {
  it("denies omitted sections instead of writing undefined permissions", () => {
    const permissions = normalizeModulePermissions("sales", { projects: true });
    expect(permissions.projects).toBe(true);
    expect(permissions.calculator).toBe(false);
    expect(portalModules.every((module) => typeof permissions[module] === "boolean")).toBe(true);
  });
  it("does not permit user administration outside the assigned role", () => {
    expect(normalizeModulePermissions("sales", { users: true }).users).toBe(false);
  });
  it("preserves full access for the senior administrator", () => {
    const permissions = normalizeModulePermissions("admin", { users: false });
    for (const module of portalModules) expect(permissions[module]).toBe(true);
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

describe("per-user record permissions", () => {
  it("defaults each section to no edit or delete access", () => {
    const permissions = defaultRecordPermissions();
    for (const module of portalModules) {
      expect(permissions[module]).toEqual({ edit: false, delete: false });
    }
  });

  it("requires module access and the matching record action grant", () => {
    const modulePermissions = normalizeModulePermissions("sales", { ledger: true });
    const recordPermissions = defaultRecordPermissions();
    recordPermissions.ledger.edit = true;
    expect(canManageRecord("sales", "ledger", modulePermissions, recordPermissions, "edit")).toBe(true);
    expect(canManageRecord("sales", "ledger", modulePermissions, recordPermissions, "delete")).toBe(false);
    modulePermissions.ledger = false;
    expect(canManageRecord("sales", "ledger", modulePermissions, recordPermissions, "edit")).toBe(false);
  });

  it("keeps full record access reserved for administrators", () => {
    expect(
      canManageRecord(
        "admin",
        "ledger",
        normalizeModulePermissions("admin", {}),
        defaultRecordPermissions(),
        "delete",
      ),
    ).toBe(true);
  });
});
