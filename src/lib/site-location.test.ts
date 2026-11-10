import { describe, expect, it } from "vitest";
import {
  emptyProjectLocation,
  formatProjectArea,
  parseOsmLocation,
  parseSavedProjectLocation,
  projectLocationSchema,
  utmPolygonCentroid,
  utmToWgs84,
} from "./site-location";

describe("UTM project location", () => {
  it("finds the polygon centroid independent of vertex winding", () => {
    const polygon = [
      { e: 500_000, n: 4_000_000 },
      { e: 500_100, n: 4_000_000 },
      { e: 500_100, n: 4_000_100 },
      { e: 500_000, n: 4_000_100 },
    ];
    expect(utmPolygonCentroid(polygon)).toEqual({ e: 500_050, n: 4_000_050 });
    expect(utmPolygonCentroid([...polygon].reverse())).toEqual({ e: 500_050, n: 4_000_050 });
  });

  it("converts a known London coordinate from UTM zone 30 north", () => {
    const { latitude, longitude } = utmToWgs84({ e: 699_316.234, n: 5_710_163.758 }, 30, "north");
    expect(latitude).toBeCloseTo(51.5074, 4);
    expect(longitude).toBeCloseTo(-0.1278, 4);
  });

  it("uses only four OSM address levels, without guessing a city from the county", () => {
    const location = parseOsmLocation({
      address: {
        country: "ایران",
        state: "خراسان رضوی",
        town: "مشهد",
        county: "اطلاعات شهرستان نباید جای شهر استفاده شود",
        village: null,
      },
    });

    expect(location).toEqual({
      country: "ایران",
      province: "خراسان رضوی",
      city: "مشهد",
      village: "",
      source: "osm",
    });
    expect(formatProjectArea(location)).toBe(
      "کشور: ایران · استان: خراسان رضوی · شهر: مشهد · روستا: —",
    );
  });

  it("keeps the project area to exactly four editable address fields", () => {
    expect(formatProjectArea(emptyProjectLocation)).toBe("کشور: — · استان: — · شهر: — · روستا: —");
  });

  it("accepts the flat project-location shape returned by the API", () => {
    expect(
      projectLocationSchema.parse({
        country: "ایران",
        province: "تهران",
        city: "شهر قدس",
        village: "",
        source: "osm",
      }),
    ).toEqual({
      country: "ایران",
      province: "تهران",
      city: "شهر قدس",
      village: "",
      source: "osm",
    });
  });

  it("loads saved Neshan locations as editable manual locations", () => {
    expect(
      parseSavedProjectLocation({
        country: "ایران",
        province: "تهران",
        city: "شهر قدس",
        village: "",
        source: "neshan",
      }),
    ).toEqual({
      country: "ایران",
      province: "تهران",
      city: "شهر قدس",
      village: "",
      source: "manual",
    });
  });
});
