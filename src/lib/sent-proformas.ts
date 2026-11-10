import { z } from "zod";
import type { Inputs } from "@/lib/metrage";

export const SENT_PROFORMAS_KEY = "sent-proformas-v1";

const sentProformaSchema = z.object({
  id: z.string().min(1),
  customer: z.string().min(1),
  number: z.string().min(1),
  date: z.string().min(1),
  sentAt: z.string().datetime(),
  totalRial: z.number().nonnegative(),
  squareMetres: z.number().positive(),
  dimensions: z.object({
    spans: z.number().positive(),
    width: z.number().positive(),
    length: z.number().positive(),
    columnHeight: z.number().positive(),
    structure: z.enum(["spanish", "iranian"]),
  }),
  followUpRequired: z.boolean(),
  followUpResult: z.string(),
  actionStatus: z.enum(["pending", "in_progress", "done"]),
});

export const sentProformasSchema = z.array(sentProformaSchema);
export type SentProforma = z.infer<typeof sentProformaSchema>;
export type SentProformaDraft = Omit<
  SentProforma,
  "id" | "sentAt" | "followUpRequired" | "followUpResult" | "actionStatus"
>;
export type SentProformaUpdate = Pick<
  SentProforma,
  "followUpRequired" | "followUpResult" | "actionStatus"
>;

export function parseSentProformas(value: string | null): SentProforma[] {
  if (value === null) return [];
  const parsed = sentProformasSchema.safeParse(JSON.parse(value));
  if (!parsed.success) throw new Error("ذخیرهٔ پیش‌فاکتورهای ارسال‌شده ساختار معتبر ندارد.");
  return parsed.data;
}

export function createSentProforma(
  draft: SentProformaDraft,
  id: string = globalThis.crypto.randomUUID(),
  sentAt = new Date().toISOString(),
): SentProforma {
  return sentProformaSchema.parse({
    ...draft,
    id,
    sentAt,
    followUpRequired: false,
    followUpResult: "",
    actionStatus: "pending",
  });
}

export function addSentProforma(records: SentProforma[], record: SentProforma): SentProforma[] {
  if (
    records.some(
      (existing) =>
        existing.number.trim().toLocaleLowerCase() === record.number.trim().toLocaleLowerCase(),
    )
  ) {
    throw new Error("این شمارهٔ پیش‌فاکتور قبلاً در فهرست ارسال‌شده‌ها ثبت شده است.");
  }
  return [record, ...records];
}

export function updateSentProforma(
  records: SentProforma[],
  id: string,
  update: Partial<SentProformaUpdate>,
): SentProforma[] {
  if (!records.some((record) => record.id === id))
    throw new Error("پیش‌فاکتور موردنظر در فهرست پیدا نشد.");
  return records.map((record) =>
    record.id === id ? sentProformaSchema.parse({ ...record, ...update }) : record,
  );
}

export function sentProformaDraft(
  details: Omit<SentProformaDraft, "dimensions">,
  inputs: Inputs,
): SentProformaDraft {
  return {
    ...details,
    dimensions: {
      spans: inputs.spans,
      width: inputs.width,
      length: inputs.length,
      columnHeight: inputs.columnHeight,
      structure: inputs.structure,
    },
  };
}
