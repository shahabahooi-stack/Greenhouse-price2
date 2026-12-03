import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  createUser: vi.fn(),
  resetPasswordForEmail: vi.fn(),
}));

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: mocks.from,
    auth: {
      admin: { createUser: mocks.createUser },
      resetPasswordForEmail: mocks.resetPasswordForEmail,
    },
  },
}));

import { handlePortalLogin } from "./portal.server";

function profileQuery(result: { data: unknown; error: unknown }) {
  const maybeSingle = vi.fn().mockResolvedValue(result);
  const eq = vi.fn().mockReturnValue({ maybeSingle });
  const select = vi.fn().mockReturnValue({ eq });
  return { select };
}

function requestFor(payload: unknown, origin?: string) {
  const headers = new Headers({ "content-type": "application/json" });
  if (origin) headers.set("origin", origin);
  return new Request("https://app.example.test/api/login", {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
}

async function readResponse(response: Response) {
  return response.json() as Promise<Record<string, unknown>>;
}

const registrationPayload = {
  action: "register",
  email: "staff@example.com",
  username: "staff01",
  displayName: "Staff Member",
  requestedRole: "viewer",
  password: "StrongPass123",
};

describe("portal registration and password recovery", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.from.mockReturnValue(profileQuery({ data: null, error: null }));
  });

  afterEach(() => vi.restoreAllMocks());

  it("returns a specific message for weak or compromised registration passwords", async () => {
    mocks.createUser.mockResolvedValue({
      data: { user: null },
      error: {
        name: "AuthApiError",
        message: "Password is weak or easy to guess",
        code: "weak_password",
        status: 400,
      },
    });

    const response = await handlePortalLogin(requestFor(registrationPayload));
    const body = await readResponse(response);

    expect(response.status).toBe(400);
    expect(body["error"]).toBe(
      "رمز عبور انتخابی ضعیف یا قابل حدس است. لطفاً رمزی قوی‌تر (حداقل ۸ کاراکتر شامل حروف بزرگ و کوچک انگلیسی و اعداد) انتخاب کنید.",
    );
  });

  it("returns a conflict when the auth service reports an existing email", async () => {
    mocks.createUser.mockResolvedValue({
      data: { user: null },
      error: { name: "AuthApiError", message: "User already registered", status: 422 },
    });

    const response = await handlePortalLogin(requestFor(registrationPayload));
    const body = await readResponse(response);

    expect(response.status).toBe(409);
    expect(body["error"]).toBe("این ایمیل قبلاً در سامانه ثبت شده است.");
  });

  it("returns the original auth error message for other registration failures", async () => {
    mocks.createUser.mockResolvedValue({
      data: { user: null },
      error: { name: "AuthApiError", message: "Auth service is unavailable", status: 503 },
    });

    const response = await handlePortalLogin(requestFor(registrationPayload));
    const body = await readResponse(response);

    expect(response.status).toBe(503);
    expect(body["error"]).toBe("Auth service is unavailable");
  });

  it("requires an identifier for password recovery", async () => {
    const response = await handlePortalLogin(
      requestFor({ action: "forgot_password", identifier: "  " }),
    );
    const body = await readResponse(response);

    expect(response.status).toBe(400);
    expect(body["error"]).toBe("نام کاربری یا ایمیل کاری خود را وارد کنید.");
    expect(mocks.resetPasswordForEmail).not.toHaveBeenCalled();
  });

  it("resolves usernames and sends recovery email to the login page", async () => {
    mocks.from.mockReturnValue(profileQuery({
      data: { email: "staff@example.com" },
      error: null,
    }));
    mocks.resetPasswordForEmail.mockResolvedValue({ error: null });

    const response = await handlePortalLogin(
      requestFor({ action: "forgot_password", identifier: "staff01" }, "https://portal.test"),
    );
    const body = await readResponse(response);

    expect(response.status).toBe(200);
    expect(body).toEqual({
      success: true,
      message: "پیوند بازیابی رمز عبور ارسال شد. لطفاً ایمیل خود (و پوشه Spam) را بررسی کنید.",
    });
    expect(mocks.resetPasswordForEmail).toHaveBeenCalledWith("staff@example.com", {
      redirectTo: "https://portal.test/login",
    });
  });

  it("returns not found when a recovery username has no profile", async () => {
    const response = await handlePortalLogin(
      requestFor({ action: "forgot_password", identifier: "missing01" }),
    );
    const body = await readResponse(response);

    expect(response.status).toBe(404);
    expect(body["error"]).toBe("کاربری با این مشخصات یافت نشد.");
  });

  it("uses the configured fallback origin for email-based recovery", async () => {
    mocks.resetPasswordForEmail.mockResolvedValue({ error: null });

    const response = await handlePortalLogin(
      requestFor({ action: "forgot_password", identifier: "staff@example.com" }),
    );

    expect(response.status).toBe(200);
    expect(mocks.resetPasswordForEmail).toHaveBeenCalledWith("staff@example.com", {
      redirectTo: "https://sazman.kiankesht.com/login",
    });
  });

  it("returns a gateway error when the recovery email cannot be sent", async () => {
    mocks.resetPasswordForEmail.mockResolvedValue({
      error: { message: "Email provider unavailable" },
    });

    const response = await handlePortalLogin(
      requestFor({ action: "forgot_password", identifier: "staff@example.com" }),
    );
    const body = await readResponse(response);

    expect(response.status).toBe(502);
    expect(body["error"]).toBe(
      "ارسال ایمیل بازیابی با خطا مواجه شد؛ لطفاً با مدیر سامانه تماس بگیرید.",
    );
  });
});
