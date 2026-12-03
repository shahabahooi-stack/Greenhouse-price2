import { z } from "zod";

const operationSchema = z.object({
  action: z.enum(["delete", "update"]),
  id: z.string().trim().uuid(),
  patch: z.record(z.string(), z.unknown()).optional(),
});
const tokenSchema = z.string().trim().min(1).max(10_000);

// Accept existing clients that send the session in JSON, as well as Bearer auth.
export function parseTransactionRequest(payload: unknown, authorization: string | null) {
  const operation = operationSchema.safeParse(payload);
  if (!operation.success) {
    const invalidId = operation.error.issues.some((issue) => issue.path[0] === "id");
    return {
      ok: false as const,
      status: 400,
      error: invalidId
        ? "شناسه سند مالی معتبر نیست؛ فهرست اسناد را تازه‌سازی و دوباره انتخاب کنید."
        : "نوع عملیات مالی معتبر نیست؛ صفحه را تازه‌سازی کنید.",
    };
  }
  const bodyToken =
    typeof payload === "object" && payload !== null && "token" in payload
      ? payload.token
      : undefined;
  const token = tokenSchema.safeParse(
    authorization === null ? bodyToken : authorization.match(/^Bearer\s+(\S+)$/i)?.[1],
  );
  if (!token.success) {
    return {
      ok: false as const,
      status: 401,
      error: "نشست ورود معتبر نیست؛ دوباره وارد سامانه شوید.",
    };
  }
  return { ok: true as const, data: { ...operation.data, token: token.data } };
}
