import { describe, expect, it } from "vitest";
import { runQuery, type D1Like, type StoreUser } from "./server";

function fakeDb(): D1Like {
  const stmt = () => ({
    bind: () => stmt(),
    all: async () => ({ results: [], success: true }),
    first: async () => null,
    run: async () => ({ results: [], success: true, meta: { changes: 1 } }),
  });
  return { prepare: () => stmt(), batch: async (s: unknown[]) => s.map(() => ({ results: [], success: true })), exec: async () => ({ success: true }) } as unknown as D1Like;
}
const user = (role: string): StoreUser => ({ id: "u1", email: "a@b.c", username: "a", display_name: "", requested_role: null, created_at: "", status: "active", role, avatar_path: null });

describe("project_transactions access", () => {
  it("sales cannot edit or delete", async () => {
    const db = fakeDb();
    expect((await runQuery({ table: "project_transactions", action: "update", patch: { amount_rial: 1 } }, user("sales"), db)).error?.code).toBe("42501");
    expect((await runQuery({ table: "project_transactions", action: "delete", filters: [] }, user("sales"), db)).error?.code).toBe("42501");
  });
  it("accountant can edit and delete but cannot void", async () => {
    const db = fakeDb();
    expect((await runQuery({ table: "project_transactions", action: "update", patch: { amount_rial: 1 }, filters: [{ col: "id", op: "eq", value: "x" }] }, user("accountant"), db)).error).toBeNull();
    expect((await runQuery({ table: "project_transactions", action: "delete", filters: [] }, user("accountant"), db)).error).toBeNull();
    expect((await runQuery({ table: "project_transactions", action: "update", patch: { voided_at: "now", void_reason: "r" }, filters: [] }, user("accountant"), db)).error?.code).toBe("42501");
  });
  it("admin void needs a reason and nothing else", async () => {
    const db = fakeDb();
    expect((await runQuery({ table: "project_transactions", action: "update", patch: { voided_at: "now" }, filters: [] }, user("admin"), db)).error?.code).toBe("22023");
    expect((await runQuery({ table: "project_transactions", action: "update", patch: { voided_at: "now", void_reason: "r", amount_rial: 2 }, filters: [] }, user("admin"), db)).error?.code).toBe("22023");
    expect((await runQuery({ table: "project_transactions", action: "update", patch: { voided_at: "now", void_reason: "r" }, filters: [{ col: "id", op: "eq", value: "x" }] }, user("admin"), db)).error).toBeNull();
  });
});
