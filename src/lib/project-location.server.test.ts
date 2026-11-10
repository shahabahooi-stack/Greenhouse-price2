import { afterEach, describe, expect, it, vi } from "vitest";
import { handleProjectLocation } from "./project-location.server";

const request = (body: unknown) =>
  new Request("http://localhost/api/project-location", {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });

describe("OpenStreetMap project-location endpoint", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("rejects coordinates outside Iran before contacting the provider", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const response = await handleProjectLocation(request({ latitude: 51.5, longitude: -0.1 }));

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns only the requested four address fields", async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(_input));
      expect(url.searchParams.get("zoom")).toBe("13");
      expect(new Headers(init?.headers).get("User-Agent")).toBe("GreenhousePriceKiankesht/1.0");
      return Response.json({
        address: {
          country: "ایران",
          state: "خراسان رضوی",
          town: "مشهد",
          village: "نمونه",
          county: "این فیلد نباید به شهر تبدیل شود",
        },
        display_name: "این نشانی نباید به کلاینت برسد",
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const response = await handleProjectLocation(request({ latitude: 36.3, longitude: 59.6 }));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      country: "ایران",
      province: "خراسان رضوی",
      city: "مشهد",
      village: "نمونه",
      source: "osm",
    });
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});
