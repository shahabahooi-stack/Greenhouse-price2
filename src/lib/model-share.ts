import { z } from "zod";
import type { Inputs } from "./metrage";
import { dimensionSchema } from "./dimension-validation";
import { DEFAULT_CORRIDOR_WIDTH, DEFAULT_GUTTER_SLOPE } from "./greenhouse-layout";

const numeric = (min: number, max: number, integer = false) =>
  z
    .string()
    .regex(/^(?:0|[1-9]\d*)(?:\.\d+)?$/)
    .transform(Number)
    .pipe(
      z
        .number()
        .finite()
        .min(min)
        .max(max)
        .refine((value) => !integer || Number.isSafeInteger(value)),
    );

const searchSchema = z.object({
  n: numeric(1, 12, true),
  w: numeric(8, 9.6).refine((value) => value === 8 || value === 9 || value === 9.6),
  l: numeric(5, 120),
  h: numeric(2.5, 5),
  t: z.enum(["s", "i"]),
  c: z.enum(["n", "y"]),
  a: z.enum(["n", "y"]).optional(),
  m: z.enum(["p", "h"]).optional(),
  k: z.enum(["n", "y"]),
  ks: numeric(1, 12, true),
  kb: z.enum(["n", "y"]),
  r: z.enum(["n", "y"]),
  cw: numeric(1, 20),
  sl: numeric(0, 10),
});

export type ParsedModelShare = { valid: true; inputs: Inputs; slope: number } | { valid: false };

export function createModelShareUrl(
  origin: string,
  inputs: Inputs,
  slope = DEFAULT_GUTTER_SLOPE,
  accessToken?: string,
) {
  const url = new URL("/model", origin);
  const params = url.searchParams;
  params.set("n", String(inputs.spans));
  params.set("w", String(inputs.width));
  params.set("l", String(inputs.length));
  params.set("h", String(inputs.columnHeight));
  params.set("t", inputs.structure === "spanish" ? "s" : "i");
  params.set("c", inputs.covering ? "y" : "n");
  params.set(
    "m",
    inputs.coveringMaterial === "plastic-roof-and-walls" ? "p" : "h",
  );
  params.set("k", inputs.skylight ? "y" : "n");
  params.set("ks", String(inputs.skylightSpans));
  params.set("kb", inputs.skylightButterfly ? "y" : "n");
  params.set("r", inputs.reverseCorridor ? "y" : "n");
  params.set("cw", String(inputs.corridorWidth ?? DEFAULT_CORRIDOR_WIDTH));
  params.set("sl", String(slope));
  if (accessToken) params.set("tk", accessToken);
  if (!parseModelShareSearch(Object.fromEntries(params)).valid) {
    throw new RangeError(
      "These dimensions are outside the supported range for a shareable 3D model.",
    );
  }
  return url.toString();
}

export function parseModelShareSearch(search: Record<string, unknown>): ParsedModelShare {
  const keys = ["n", "w", "l", "h", "t", "c", "a", "m", "k", "ks", "kb", "r", "cw", "sl"] as const;
  const numericKeys = new Set(["n", "w", "l", "h", "ks", "cw", "sl"]);
  const values = Object.fromEntries(
    keys.map((key) => {
      const value = search[key];
      return [
        key,
        typeof value === "string" ||
        (numericKeys.has(key) && typeof value === "number" && Number.isFinite(value))
          ? String(value)
          : undefined,
      ];
    }),
  );
  const parsed = searchSchema.safeParse(values);
  if (!parsed.success) return { valid: false };
  const value = parsed.data;
  const inputs: Inputs = {
    spans: value.n,
    width: value.w,
    length: value.l,
    columnHeight: value.h,
    structure: value.t === "s" ? "spanish" : "iranian",
    covering: value.c === "y",
    coveringMaterial:
      value.m === "p" || (!value.m && value.a === "y")
        ? "plastic-roof-and-walls"
        : "plastic-roof-polycarbonate-walls",
    plasticTube: true,
    skylight: value.k === "y",
    skylightSpans: value.ks,
    skylightButterfly: value.kb === "y",
    reverseCorridor: value.r === "y",
    corridorWidth: value.cw,
  };
  if (dimensionSchema.safeParse(inputs).success === false) return { valid: false };
  return { valid: true, inputs, slope: value.sl };
}
