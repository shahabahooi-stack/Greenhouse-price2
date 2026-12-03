import { describe, expect, it } from "vitest";
import { parseTransactionRequest } from "./transaction-request";

const id = "a53519eb-4981-40ef-8d50-119b56ba4891";

describe("finance operation request validation", () => {
  it("accepts a delete with Bearer authentication and no body token", () => {
    expect(parseTransactionRequest({ action: "delete", id }, "Bearer session-token")).toEqual({
      ok: true,
      data: { action: "delete", id, token: "session-token" },
    });
  });

  it("continues to accept existing clients using a JSON token", () => {
    expect(parseTransactionRequest({ action: "delete", id, token: "session-token" }, null).ok)
      .toBe(true);
  });

  it("normalizes whitespace around a valid record ID", () => {
    const result = parseTransactionRequest(
      { action: "delete", id: ` ${id} ` },
      "Bearer session-token",
    );
    expect(result.ok && result.data.id).toBe(id);
  });

  it("retains updates and their patch", () => {
    const patch = { description: "Updated" };
    const result = parseTransactionRequest({ action: "update", id, patch }, "Bearer token");
    expect(result.ok && result.data.patch).toEqual(patch);
  });

  it.each([undefined, "", 123, "not-a-uuid"])("rejects invalid IDs: %s", (invalidId) => {
    const result = parseTransactionRequest(
      { action: "delete", id: invalidId },
      "Bearer session-token",
    );
    expect(result).toMatchObject({ ok: false, status: 400 });
    expect(!result.ok && result.error).toContain("شناسه سند");
  });

  it("identifies an unsupported operation", () => {
    const result = parseTransactionRequest({ action: "drop", id }, "Bearer token");
    expect(!result.ok && result.error).toContain("نوع عملیات");
  });

  it.each([{}, { token: "" }, { token: 123 }])("rejects missing or invalid sessions", (session) => {
    expect(parseTransactionRequest({ action: "delete", id, ...session }, null))
      .toMatchObject({ ok: false, status: 401 });
  });

  it("does not fall back to JSON when an invalid auth header was supplied", () => {
    expect(parseTransactionRequest(
      { action: "delete", id, token: "body-token" },
      "Basic wrong",
    )).toMatchObject({ ok: false, status: 401 });
  });
});
