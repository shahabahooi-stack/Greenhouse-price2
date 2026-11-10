import { z } from "zod";

export const SITE_LOCATION_KEY = "greenhouse-project-location-v1";

export const emptyProjectLocation = {
  country: "",
  province: "",
  city: "",
  village: "",
  source: "manual" as const,
};

const utmPointSchema = z.object({
  e: z.number().finite().min(100_000).max(900_000),
  n: z.number().finite().min(0).max(10_000_000),
});

export const projectLocationSchema = z.object({
  country: z.string(),
  province: z.string(),
  city: z.string(),
  village: z.string(),
  source: z.enum(["osm", "manual"]),
});

export type UtmPoint = z.infer<typeof utmPointSchema>;
export type ProjectLocation = z.infer<typeof projectLocationSchema>;

export function parseSavedProjectLocation(value: unknown): ProjectLocation {
  const parsed = projectLocationSchema.safeParse(value);
  if (parsed.success) return parsed.data;

  if (
    typeof value === "object" &&
    value !== null &&
    "source" in value &&
    value.source === "neshan"
  ) {
    return projectLocationSchema.parse({ ...value, source: "manual" });
  }

  return projectLocationSchema.parse(value);
}

const osmResultSchema = z.object({
  address: z.object({
    country: z.string().nullish(),
    state: z.string().nullish(),
    province: z.string().nullish(),
    city: z.string().nullish(),
    town: z.string().nullish(),
    municipality: z.string().nullish(),
    village: z.string().nullish(),
    hamlet: z.string().nullish(),
  }),
});

function polygonArea(points: UtmPoint[]) {
  let twiceArea = 0;
  for (let i = 0; i < points.length; i++) {
    const current = points[i]!;
    const next = points[(i + 1) % points.length]!;
    twiceArea += current.e * next.n - next.e * current.n;
  }
  return twiceArea;
}

export function utmPolygonCentroid(points: UtmPoint[]): UtmPoint {
  if (points.length < 3) throw new Error("برای مکان‌یابی، حداقل سه نقطهٔ UTM لازم است.");
  points.forEach((point) => utmPointSchema.parse(point));

  const twiceArea = polygonArea(points);
  if (Math.abs(twiceArea) < 1) {
    throw new Error("نقاط UTM زمین مساحت معتبر ندارند.");
  }

  let east = 0;
  let north = 0;
  for (let i = 0; i < points.length; i++) {
    const current = points[i]!;
    const next = points[(i + 1) % points.length]!;
    const cross = current.e * next.n - next.e * current.n;
    east += (current.e + next.e) * cross;
    north += (current.n + next.n) * cross;
  }

  const centroid = { e: east / (3 * twiceArea), n: north / (3 * twiceArea) };
  return utmPointSchema.parse(centroid);
}

export function utmToWgs84(point: UtmPoint, zone: number, hemisphere: "north" | "south") {
  utmPointSchema.parse(point);
  if (!Number.isInteger(zone) || zone < 1 || zone > 60) {
    throw new Error("زون UTM باید عدد صحیحی بین ۱ تا ۶۰ باشد.");
  }

  const semiMajor = 6_378_137;
  const eccentricitySquared = 0.0066943799901413165;
  const scale = 0.9996;
  const easting = point.e - 500_000;
  const northing = point.n - (hemisphere === "south" ? 10_000_000 : 0);
  const meridionalArc = northing / scale;
  const mu =
    meridionalArc /
    (semiMajor *
      (1 -
        eccentricitySquared / 4 -
        (3 * eccentricitySquared ** 2) / 64 -
        (5 * eccentricitySquared ** 3) / 256));
  const e1 = (1 - Math.sqrt(1 - eccentricitySquared)) / (1 + Math.sqrt(1 - eccentricitySquared));
  const phi1 =
    mu +
    ((3 * e1) / 2 - (27 * e1 ** 3) / 32) * Math.sin(2 * mu) +
    ((21 * e1 ** 2) / 16 - (55 * e1 ** 4) / 32) * Math.sin(4 * mu) +
    ((151 * e1 ** 3) / 96) * Math.sin(6 * mu) +
    ((1097 * e1 ** 4) / 512) * Math.sin(8 * mu);
  const eccentricityPrimeSquared = eccentricitySquared / (1 - eccentricitySquared);
  const sinPhi1 = Math.sin(phi1);
  const cosPhi1 = Math.cos(phi1);
  const tanPhi1 = Math.tan(phi1);
  const n1 = semiMajor / Math.sqrt(1 - eccentricitySquared * sinPhi1 ** 2);
  const t1 = tanPhi1 ** 2;
  const c1 = eccentricityPrimeSquared * cosPhi1 ** 2;
  const r1 =
    (semiMajor * (1 - eccentricitySquared)) / (1 - eccentricitySquared * sinPhi1 ** 2) ** 1.5;
  const d = easting / (n1 * scale);
  const latitude =
    phi1 -
    ((n1 * tanPhi1) / r1) *
      (d ** 2 / 2 -
        ((5 + 3 * t1 + 10 * c1 - 4 * c1 ** 2 - 9 * eccentricityPrimeSquared) * d ** 4) / 24 +
        ((61 + 90 * t1 + 298 * c1 + 45 * t1 ** 2 - 252 * eccentricityPrimeSquared - 3 * c1 ** 2) *
          d ** 6) /
          720);
  const longitudeOffset =
    (d -
      ((1 + 2 * t1 + c1) * d ** 3) / 6 +
      ((5 - 2 * c1 + 28 * t1 - 3 * c1 ** 2 + 8 * eccentricityPrimeSquared + 24 * t1 ** 2) *
        d ** 5) /
        120) /
    cosPhi1;
  const centralMeridian = (((zone - 1) * 6 - 180 + 3) * Math.PI) / 180;

  return {
    latitude: (latitude * 180) / Math.PI,
    longitude: ((centralMeridian + longitudeOffset) * 180) / Math.PI,
  };
}

export function parseOsmLocation(value: unknown): ProjectLocation {
  const result = osmResultSchema.safeParse(value);
  if (!result.success) throw new Error("سرویس نقشه پاسخ مکان‌یابی معتبری نداد.");

  const address = result.data.address;
  const location = {
    country: address.country?.trim() ?? "",
    province: (address.state ?? address.province)?.trim() ?? "",
    city: (address.city ?? address.town ?? address.municipality)?.trim() ?? "",
    village: (address.village ?? address.hamlet)?.trim() ?? "",
    source: "osm" as const,
  };
  if (!location.country && !location.province && !location.city && !location.village) {
    throw new Error("نقشه برای این مختصات کشور، استان، شهر یا روستا را پیدا نکرد.");
  }
  return location;
}

export function formatProjectArea(location: ProjectLocation): string {
  return [
    `کشور: ${location.country || "—"}`,
    `استان: ${location.province || "—"}`,
    `شهر: ${location.city || "—"}`,
    `روستا: ${location.village || "—"}`,
  ].join(" · ");
}
