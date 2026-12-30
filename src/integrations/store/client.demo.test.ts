import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/demo-mode", () => ({
  clearDemoSession: vi.fn(),
  DEMO_ACCESS_TOKEN: "demo-preview-token",
  DEMO_USER_EMAIL: "demo@preview.local",
  DEMO_USER_ID: "demo-user-0001",
  hasDemoSession: () => true,
  isDemoModeEnabled: true,
}));

import { selectBatch, supabase } from "./client";

describe("preview-only demo storage", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("returns empty single and batch reads without requesting the real database", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const single = await supabase.from("projects").select("*");
    const batch = await selectBatch([
      supabase.from("projects").select("*"),
      supabase.from("profiles").select("*").maybeSingle(),
    ] as const);
    expect(single.data).toEqual([]);
    expect(single.error).toBeNull();
    expect(batch[0].data).toEqual([]);
    expect(batch[1].data).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("rejects mutations, rpc and uploads rather than claiming they were saved", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const insert = await supabase.from("projects").insert({ name: "example" });
    const update = await supabase.from("projects").update({ name: "example" });
    const remove = await supabase.from("projects").delete();
    const rpc = await supabase.rpc("example");
    const upload = await supabase.storage.from("documents").upload("test.txt", new Blob(["test"]));
    for (const result of [insert, update, remove, rpc, upload]) {
      expect(result.error?.message).toContain("غیرفعال");
    }
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
