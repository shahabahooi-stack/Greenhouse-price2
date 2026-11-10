import { z } from "zod";
import { parseOsmLocation } from "@/lib/site-location";

const requestSchema = z.object({
  latitude: z.number().finite().min(24).max(40),
  longitude: z.number().finite().min(44).max(64),
});

let lastRequestAt = 0;

function jsonResponse(body: unknown, status: number) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function handleProjectLocation(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0]?.trim() !== "application/json") {
    return jsonResponse({ error: "درخواست مکان‌یابی معتبر نیست." }, 415);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "مختصات ارسالی معتبر نیست." }, 400);
  }

  const coordinates = requestSchema.safeParse(body);
  if (!coordinates.success) {
    return jsonResponse({ error: "مختصات باید داخل محدودهٔ ایران باشد." }, 400);
  }

  if (Date.now() - lastRequestAt < 1_000) {
    return jsonResponse({ error: "یک لحظه صبر کنید و دوباره تلاش کنید." }, 429);
  }
  lastRequestAt = Date.now();

  const url = new URL("https://nominatim.openstreetmap.org/reverse");
  url.search = new URLSearchParams({
    format: "jsonv2",
    addressdetails: "1",
    zoom: "13",
    "accept-language": "fa,en",
    lat: String(coordinates.data.latitude),
    lon: String(coordinates.data.longitude),
  }).toString();

  let response: Response;
  try {
    response = await fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": "GreenhousePriceKiankesht/1.0",
      },
      signal: AbortSignal.timeout(10_000),
    });
  } catch (cause) {
    console.error("OpenStreetMap reverse geocoding request failed.", cause);
    return jsonResponse({ error: "اتصال به سرویس مکان‌یابی برقرار نشد." }, 502);
  }

  if (!response.ok) {
    console.error(
      "OpenStreetMap reverse geocoding returned an unsuccessful status.",
      response.status,
    );
    return jsonResponse(
      { error: "سرویس نقشه نتوانست محدودهٔ این مختصات را بازیابی کند." },
      response.status === 429 ? 429 : 502,
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return jsonResponse({ error: "پاسخ سرویس نقشه قابل خواندن نیست." }, 502);
  }

  try {
    return jsonResponse(parseOsmLocation(payload), 200);
  } catch (cause) {
    console.error("OpenStreetMap reverse geocoding response was invalid.", cause);
    return jsonResponse(
      { error: cause instanceof Error ? cause.message : "پاسخ سرویس نقشه معتبر نبود." },
      502,
    );
  }
}
