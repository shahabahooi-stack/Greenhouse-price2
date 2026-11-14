import { describe, expect, it } from "vitest";
import { appRoles, canAccessModule } from "./roles";

describe("portal role access", () => {
  it("defines the five assigned portal roles", () => {
    expect(appRoles).toEqual(["admin", "sales", "engineering", "factory", "procurement", "accountant"]);
  });

  it("reserves audit, pricing, and user administration for admins", () => {
    for (const role of appRoles) {
      expect(canAccessModule(role, "dashboard")).toBe(true);
      expect(canAccessModule(role, "calculator")).toBe(role !== "accountant");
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

import { canAccessModule as can2 } from "./roles";
describe("accountant role", () => {
  it("opens the project ledger but not calculator or pricing", () => {
    expect(can2("accountant", "ledger")).toBe(true);
    expect(can2("accountant", "calculator")).toBe(false);
    expect(can2("accountant", "pricing")).toBe(false);
  });
});
