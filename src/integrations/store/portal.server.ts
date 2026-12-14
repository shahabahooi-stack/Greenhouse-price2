import { z } from "zod";
import {
  appRoles,
  canAccessModule,
  defaultModulePermissions,
  isAccessModule,
  normalizeModulePermissions,
  portalModules,
  type AppRole,
} from "@/integrations/supabase/roles";
import {
  bindings,
  clearSessionCookie,
  createSessionCookie,
  currentUser,
  ensureSchema,
  hashPassword,
  json,
  loadUser,
  nowIso,
  randomPassword,
  readCookie,
  SESSION_COOKIE,
  sessionPayload,
  type D1Like,
  type StoreUser,
  verifyPassword,
} from "@/integrations/store/server";

const credentialsSchema = z.object({
  identifier: z.string().trim().min(1).max(254),
  password: z.string().min(1).max(256),
});

const registrationSchema = z.object({
  email: z
    .string()
    .trim()
    .email()
    .max(254)
    .transform((value) => value.toLowerCase()),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9._-]{3,40}$/),
  displayName: z.string().trim().min(1).max(100),
  requestedRole: z.enum(appRoles).refine((role) => role !== "admin"),
  password: z.string().min(8).max(256),
});

const passwordChangeSchema = z.object({
  action: z.literal("change_password"),
  currentPassword: z.string().min(1).max(256),
  newPassword: z.string().min(8).max(256),
});

const resetRequestSchema = z.object({
  action: z.literal("reset_request"),
  identifier: z.string().trim().min(1).max(254),
});

const updateUserSchema = z.object({
  userId: z.string().uuid(),
  role: z.enum(appRoles).optional(),
  displayName: z.string().trim().min(1).max(100).optional(),
  permissions: z.record(z.enum(portalModules), z.boolean()).optional(),
  action: z.enum(["approve", "reset_password", "suspend", "activate"]).optional(),
});
const deleteUserSchema = z.object({ userId: z.string().uuid() });

async function database(): Promise<D1Like> {
  const { DB } = await bindings();
  await ensureSchema(DB);
  return DB;
}

async function putRecord(
  db: D1Like,
  table: string,
  id: string,
  data: Record<string, unknown>,
): Promise<void> {
  const timestamp = nowIso();
  const payload = { ...data, id, updated_at: timestamp };
  await db
    .prepare(
      `INSERT INTO records (table_name, id, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(table_name, id) DO UPDATE SET data = json_patch(data, ?), updated_at = ?`,
    )
    .bind(table, id, JSON.stringify({ ...payload, created_at: timestamp }), timestamp, timestamp, JSON.stringify(payload), timestamp)
    .run();
}

async function patchRecord(
  db: D1Like,
  table: string,
  id: string,
  patch: Record<string, unknown>,
): Promise<void> {
  const timestamp = nowIso();
  await db
    .prepare("UPDATE records SET data = json_patch(data, ?), updated_at = ? WHERE table_name = ? AND id = ?")
    .bind(JSON.stringify({ ...patch, id, updated_at: timestamp }), timestamp, table, id)
    .run();
}

async function readRecord(db: D1Like, table: string, id: string): Promise<Record<string, unknown> | null> {
  const row = await db
    .prepare("SELECT data FROM records WHERE table_name = ? AND id = ?")
    .bind(table, id)
    .first<{ data: string }>();
  return row ? { ...(JSON.parse(row.data) as Record<string, unknown>), id } : null;
}

function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

/* ---------------------------------------------------------------- login/register */

export async function handlePortalLogin(request: Request): Promise<Response> {
  if (!sameOrigin(request)) return json({ error: "درخواست از منبع نامعتبر رد شد." }, 403);
  const db = await database();
  if (Number(request.headers.get("content-length") ?? 0) > 4_000) {
    return json({ error: "اطلاعات ورود بیش از حد مجاز است." }, 413);
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return json({ error: "اطلاعات ورود معتبر نیست." }, 400);
  }

  if (typeof payload === "object" && payload !== null && "action" in payload && payload.action === "change_password") {
    const parsedChange = passwordChangeSchema.safeParse(payload);
    if (!parsedChange.success) {
      return json({ error: "رمز فعلی و رمز جدید (حداقل ۸ نویسه) را کامل وارد کنید." }, 400);
    }
    const signedIn = await currentUser(request, db);
    if (!signedIn) return json({ error: "برای تغییر رمز ابتدا وارد شوید." }, 401);
    if (parsedChange.data.currentPassword === parsedChange.data.newPassword) {
      return json({ error: "رمز جدید باید با رمز فعلی متفاوت باشد." }, 409);
    }
    const own = await db
      .prepare("SELECT password_hash FROM users WHERE id = ?")
      .bind(signedIn.id)
      .first<{ password_hash: string }>();
    if (!own || !(await verifyPassword(parsedChange.data.currentPassword, own.password_hash))) {
      return json({ error: "رمز فعلی نادرست است." }, 401);
    }
    await db
      .prepare("UPDATE users SET password_hash = ? WHERE id = ?")
      .bind(await hashPassword(parsedChange.data.newPassword), signedIn.id)
      .run();
    await putRecord(db, "activity_logs", crypto.randomUUID(), {
      actor_id: signedIn.id,
      actor_email: signedIn.email,
      action: "password_changed",
      entity_type: "user",
      entity_id: signedIn.id,
      details: {},
    });
    return json({ success: true, message: "رمز عبور تغییر کرد." });
  }

  if (typeof payload === "object" && payload !== null && "action" in payload && payload.action === "reset_request") {
    const parsedReset = resetRequestSchema.safeParse(payload);
    if (!parsedReset.success) return json({ error: "نام کاربری یا ایمیل معتبر نیست." }, 400);
    const identifier = parsedReset.data.identifier.trim().toLowerCase();
    const account = await db
      .prepare(
        identifier.includes("@")
          ? "SELECT id, email, username, display_name FROM users WHERE email = ?"
          : "SELECT id, email, username, display_name FROM users WHERE username = ?",
      )
      .bind(identifier)
      .first<{ id: string; email: string; username: string; display_name: string }>();
    /* پاسخ برای حساب موجود و ناموجود یکسان است تا وجود نام کاربری لو نرود. */
    const acknowledgement = {
      success: true as const,
      message:
        "اگر حسابی با این مشخصات وجود داشته باشد، درخواست بازیابی رمز برای مدیر سامانه ثبت شد. رمز موقت را از مدیر سامانه بگیرید و بعد از ورود آن را تغییر دهید.",
    };
    if (!account) return json(acknowledgement);

    const recent = await db
      .prepare(
        "SELECT COUNT(*) AS total FROM records WHERE table_name = 'password_reset_requests' AND json_extract(data, '$.user_id') = ? AND json_extract(data, '$.requested_at') > ?",
      )
      .bind(account.id, new Date(Date.now() - 60 * 60 * 1000).toISOString())
      .first<{ total: number }>();
    // سقف پنج درخواست در ساعت؛ بیشتر از این، صف مدیر را شلوغ می‌کند.
    if (Number(recent?.total ?? 0) >= 5) return json(acknowledgement);

    const open = await db
      .prepare(
        "SELECT id, data FROM records WHERE table_name = 'password_reset_requests' AND json_extract(data, '$.user_id') = ? AND json_extract(data, '$.status') = 'pending' LIMIT 1",
      )
      .bind(account.id)
      .first<{ id: string; data: string }>();
    if (open) {
      const previous = JSON.parse(open.data) as Record<string, unknown>;
      await patchRecord(db, "password_reset_requests", open.id, {
        requested_at: nowIso(),
        request_count: Number(previous["request_count"] ?? 1) + 1,
      });
    } else {
      await putRecord(db, "password_reset_requests", crypto.randomUUID(), {
        user_id: account.id,
        identifier,
        email: account.email,
        username: account.username,
        display_name: account.display_name,
        status: "pending",
        requested_at: nowIso(),
        request_count: 1,
        handled_at: null,
        handled_by: null,
      });
    }
    await putRecord(db, "activity_logs", crypto.randomUUID(), {
      actor_id: account.id,
      actor_email: account.email,
      action: "password_reset_requested",
      entity_type: "user",
      entity_id: account.id,
      details: { source: "login_page" },
    });
    return json(acknowledgement);
  }

  if (typeof payload === "object" && payload !== null && "action" in payload && payload.action === "register") {
    const parsedRegistration = registrationSchema.safeParse(payload);
    if (!parsedRegistration.success) {
      return json({ error: "نام، نام کاربری، ایمیل، واحد درخواستی و رمز عبور را بررسی کنید." }, 400);
    }
    const { email, username, displayName, requestedRole, password } = parsedRegistration.data;
    const existing = await db
      .prepare("SELECT id, email, username FROM users WHERE email = ? OR username = ? LIMIT 1")
      .bind(email, username)
      .first<{ id: string }>();
    if (existing) return json({ error: "ایمیل یا نام کاربری قبلاً ثبت شده است." }, 409);

    const total = await db.prepare("SELECT COUNT(*) AS total FROM users").first<{ total: number }>();
    const isFirstAccount = Number(total?.total ?? 0) === 0;
    const userId = crypto.randomUUID();
    const createdAt = nowIso();
    await db
      .prepare(
        "INSERT INTO users (id, email, username, display_name, password_hash, requested_role, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      )
      .bind(userId, email, username, displayName, await hashPassword(password), requestedRole, createdAt)
      .run();
    await putRecord(db, "profiles", userId, {
      user_id: userId,
      email,
      username,
      display_name: displayName,
      status: "active",
      avatar_path: null,
    });
    if (isFirstAccount) {
      await putRecord(db, "user_roles", userId, { user_id: userId, role: "admin" });
      return json(
        {
          success: true,
          message:
            "حساب مدیر ارشد سامانه ساخته شد. اکنون می‌توانید وارد شوید و دسترسی سایر پرسنل را تأیید کنید.",
        },
        201,
      );
    }
    await putRecord(db, "activity_logs", crypto.randomUUID(), {
      actor_id: userId,
      actor_email: email,
      action: "register",
      entity_type: "user",
      entity_id: userId,
      details: { requested_role: requestedRole },
    });
    return json(
      {
        success: true,
        message: "درخواست عضویت شما با موفقیت ثبت شد. دسترسی شما پس از تأیید مدیر سامانه فعال خواهد شد.",
      },
      201,
    );
  }

  const parsed = credentialsSchema.safeParse(payload);
  if (!parsed.success) return json({ error: "نام کاربری یا رمز عبور معتبر نیست." }, 400);
  const identifier = parsed.data.identifier.trim().toLowerCase();

  const account = await db
    .prepare(
      identifier.includes("@")
        ? "SELECT id, password_hash FROM users WHERE email = ?"
        : "SELECT id, password_hash FROM users WHERE username = ?",
    )
    .bind(identifier)
    .first<{ id: string; password_hash: string }>();
  if (!account || !(await verifyPassword(parsed.data.password, account.password_hash))) {
    return json({ error: "نام کاربری یا رمز عبور نادرست است." }, 401);
  }

  const user = await loadUser(db, account.id);
  if (!user) return json({ error: "حساب کاربری پیدا نشد." }, 401);
  if (user.status === "suspended") {
    return json({ error: "دسترسی این حساب توسط مدیر سامانه تعلیق شده است." }, 403);
  }
  if (!user.role) {
    return json(
      { error: "حساب شما در انتظار تأیید مدیر سامانه است.", pendingApproval: true },
      403,
    );
  }

  const cookie = await createSessionCookie(request, user.id);
  await putRecord(db, "activity_logs", crypto.randomUUID(), {
    actor_id: user.id,
    actor_email: user.email,
    action: "login",
    entity_type: "user",
    entity_id: user.id,
    details: {},
  });
  return new Response(JSON.stringify({ success: true, user_id: user.id }), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Set-Cookie": cookie,
    },
  });
}

export async function handlePortalLogout(request: Request): Promise<Response> {
  if (!sameOrigin(request)) return json({ error: "درخواست از منبع نامعتبر رد شد." }, 403);
  const token = readCookie(request, SESSION_COOKIE);
  if (token) {
    const { DB } = await bindings();
    await ensureSchema(DB);
    const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
    const hex = Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
    await DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(hex).run();
  }
  return new Response(JSON.stringify({ success: true }), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Set-Cookie": clearSessionCookie(),
    },
  });
}

export async function handleSession(request: Request): Promise<Response> {
  const db = await database();
  const user = await currentUser(request, db);
  if (!user) return json({ session: null });
  const session = sessionPayload(user);
  const metadata = { ...session.user.user_metadata };
  if (user.avatar_path) metadata["avatar_path"] = user.avatar_path;
  return json({ session: { ...session, user: { ...session.user, user_metadata: metadata } } });
}

/* -------------------------------------------------------------------- admin */

export type Authorization =
  | { ok: true; user: StoreUser }
  | { ok: false; response: Response };

export async function authorizePortalUser(request: Request): Promise<Authorization> {
  const db = await database();
  const user = await currentUser(request, db);
  if (!user) return { ok: false, response: json({ error: "ابتدا وارد سامانه شوید." }, 401) };
  if (user.status === "suspended") {
    return { ok: false, response: json({ error: "دسترسی این حساب فعال نیست." }, 403) };
  }
  if (!user.role) {
    return {
      ok: false,
      response: json({ error: "برای این حساب نقش سازمانی تعریف نشده است." }, 403),
    };
  }
  return { ok: true, user };
}

async function authorizeAdmin(request: Request): Promise<Authorization> {
  const authorization = await authorizePortalUser(request);
  if (!authorization.ok) return authorization;
  if (authorization.user.role === "admin") return authorization;
  // مدیر ارشد می‌تواند مدیریت کاربران را به هر حسابی واگذار کند؛ در این حالت
  // دسترسی ذخیره‌شدهٔ ماژول «کاربران و پرسنل» جای نقش مدیر را می‌گیرد.
  const db = await database();
  const grant = await readRecord(db, "user_module_permissions", `${authorization.user.id}:users`);
  if (grant?.["allowed"] === true) return authorization;
  return { ok: false, response: json({ error: "این بخش فقط برای مدیر ارشد در دسترس است." }, 403) };
}

async function logAdminAction(
  db: D1Like,
  actor: StoreUser,
  action: string,
  entityId: string,
  details: Record<string, unknown>,
) {
  await putRecord(db, "activity_logs", crypto.randomUUID(), {
    actor_id: actor.id,
    actor_email: actor.email,
    action,
    entity_type: "user",
    entity_id: entityId,
    details,
  });
}

export async function handleAdminUsers(request: Request): Promise<Response> {
  const authorization = await authorizeAdmin(request);
  if (!authorization.ok) return authorization.response;
  if (request.method !== "GET" && !sameOrigin(request)) {
    return json({ error: "درخواست از منبع نامعتبر رد شد." }, 403);
  }
  const db = await database();
  const actor = authorization.user;

  if (request.method === "GET") {
    const accounts = await db
      .prepare("SELECT id, email, username, display_name, requested_role, created_at FROM users")
      .all<{
        id: string;
        email: string;
        username: string;
        display_name: string;
        requested_role: string | null;
        created_at: string;
      }>();
    const profiles = await db
      .prepare("SELECT id, data FROM records WHERE table_name = 'profiles'")
      .all<{ id: string; data: string }>();
    const roles = await db
      .prepare("SELECT id, data FROM records WHERE table_name = 'user_roles'")
      .all<{ id: string; data: string }>();
    const permissionRows = await db
      .prepare("SELECT id, data FROM records WHERE table_name = 'user_module_permissions'")
      .all<{ id: string; data: string }>();

    const profileById = new Map(
      (profiles.results ?? []).map((row) => [row.id, JSON.parse(row.data) as Record<string, unknown>]),
    );
    const roleById = new Map(
      (roles.results ?? []).map((row) => [row.id, JSON.parse(row.data) as Record<string, unknown>]),
    );
    const permissionsById = new Map<string, Map<string, boolean>>();
    for (const row of permissionRows.results ?? []) {
      const data = JSON.parse(row.data) as Record<string, unknown>;
      const userId = typeof data["user_id"] === "string" ? data["user_id"] : row.id;
      const module = data["module"];
      const allowed = data["allowed"];
      if (typeof module !== "string" || typeof allowed !== "boolean") continue;
      const current = permissionsById.get(userId) ?? new Map<string, boolean>();
      if (isAccessModule(module)) current.set(module, allowed);
      permissionsById.set(userId, current);
    }

    const users = (accounts.results ?? [])
      .map((account) => {
        const profile = profileById.get(account.id) ?? {};
        const roleValue = roleById.get(account.id)?.["role"];
        const role = typeof roleValue === "string" && appRoles.includes(roleValue as AppRole)
          ? (roleValue as AppRole)
          : null;
        const permissions = defaultModulePermissions(role);
        const saved = permissionsById.get(account.id);
        if (saved && role !== "admin") {
          for (const module of portalModules) {
            const allowed = saved.get(module);
            if (allowed !== undefined) permissions[module] = allowed;
          }
        }
        const requested = account.requested_role;
        return {
          user_id: account.id,
          email: account.email,
          username: account.username,
          display_name:
            typeof profile["display_name"] === "string" && profile["display_name"]
              ? profile["display_name"]
              : account.display_name,
          created_at: account.created_at,
          status: profile["status"] === "suspended" ? ("suspended" as const) : ("active" as const),
          avatar_path: typeof profile["avatar_path"] === "string" ? profile["avatar_path"] : null,
          role,
          requested_role:
            requested && appRoles.includes(requested as AppRole) ? (requested as AppRole) : null,
          permissions,
        };
      })
      .sort((a, b) => b.created_at.localeCompare(a.created_at));

    const resetRows = await db
      .prepare(
        "SELECT id, data FROM records WHERE table_name = 'password_reset_requests' AND json_extract(data, '$.status') = 'pending'",
      )
      .all<{ id: string; data: string }>();
    const passwordResetRequests = (resetRows.results ?? [])
      .map((row) => {
        const data = JSON.parse(row.data) as Record<string, unknown>;
        return {
          id: row.id,
          user_id: typeof data["user_id"] === "string" ? data["user_id"] : "",
          identifier: typeof data["identifier"] === "string" ? data["identifier"] : "",
          email: typeof data["email"] === "string" ? data["email"] : "",
          username: typeof data["username"] === "string" ? data["username"] : "",
          display_name: typeof data["display_name"] === "string" ? data["display_name"] : "",
          requested_at: typeof data["requested_at"] === "string" ? data["requested_at"] : "",
          request_count: Number(data["request_count"] ?? 1),
        };
      })
      .filter((request) => request.user_id !== "")
      .sort((a, b) => b.requested_at.localeCompare(a.requested_at))
      .slice(0, 50);

    return json({
      users,
      approvedUsers: users.filter((user) => user.role !== null),
      pendingRequests: users.filter((user) => user.role === null),
      passwordResetRequests,
    });
  }

  if (request.method === "PATCH") {
    let payload: unknown;
    try {
      payload = await request.json();
    } catch {
      return json({ error: "درخواست ویرایش کاربر معتبر نیست." }, 400);
    }
    const parsed = updateUserSchema.safeParse(payload);
    if (!parsed.success) return json({ error: "کاربر، نام، نقش یا دسترسی معتبر نیست." }, 400);
    const { userId, role, displayName, permissions, action } = parsed.data;
    const target = await db.prepare("SELECT id FROM users WHERE id = ?").bind(userId).first<{ id: string }>();
    if (!target) return json({ error: "کاربر موردنظر پیدا نشد." }, 404);

    if (action === "reset_password") {
      const temporaryPassword = randomPassword();
      await db
        .prepare("UPDATE users SET password_hash = ? WHERE id = ?")
        .bind(await hashPassword(temporaryPassword), userId)
        .run();
      // درخواست‌های باز همان کاربر با همین بازنشانی بسته می‌شوند.
      await db
        .prepare(
          "UPDATE records SET data = json_patch(data, ?), updated_at = ? WHERE table_name = 'password_reset_requests' AND json_extract(data, '$.user_id') = ? AND json_extract(data, '$.status') = 'pending'",
        )
        .bind(
          JSON.stringify({ status: "handled", handled_at: nowIso(), handled_by: actor.id }),
          nowIso(),
          userId,
        )
        .run();
      await logAdminAction(db, actor, "password_reset", userId, {});
      return json({ success: true, temporaryPassword });
    }

    if (action === "suspend" || action === "activate") {
      if (action === "suspend" && userId === actor.id) {
        return json({ error: "مدیر ارشد نمی‌تواند حساب خودش را تعلیق کند." }, 409);
      }
      if (action === "suspend") {
        const targetRole = (await readRecord(db, "user_roles", userId))?.["role"];
        if (targetRole === "admin") {
          const admins = await db
            .prepare("SELECT id, data FROM records WHERE table_name = 'user_roles' AND json_extract(data, '$.role') = 'admin'")
            .all<{ id: string; data: string }>();
          let otherActiveAdmin = false;
          for (const row of admins.results ?? []) {
            if (row.id === userId) continue;
            const otherProfile = await readRecord(db, "profiles", row.id);
            if (otherProfile?.["status"] !== "suspended") {
              otherActiveAdmin = true;
              break;
            }
          }
          if (!otherActiveAdmin) return json({ error: "تعلیق آخرین مدیر ارشد ممکن نیست." }, 409);
        }
      }
      await patchRecord(db, "profiles", userId, {
        status: action === "suspend" ? "suspended" : "active",
      });
      await logAdminAction(db, actor, action === "suspend" ? "user_suspended" : "user_activated", userId, {});
      return json({ success: true });
    }

    if (!role && !displayName && !permissions) {
      return json({ error: "برای ویرایش، نام، نقش یا دسترسی کاربر را مشخص کنید." }, 400);
    }
    if (userId === actor.id && role && role !== "admin") {
      return json({ error: "نقش مدیر ارشد خودتان را نمی‌توانید حذف کنید." }, 409);
    }

    const existing = await readRecord(db, "profiles", userId);
    if (!existing) return json({ error: "کاربر موردنظر پیدا نشد." }, 404);

    if (displayName) {
      await patchRecord(db, "profiles", userId, { display_name: displayName });
      await db.prepare("UPDATE users SET display_name = ? WHERE id = ?").bind(displayName, userId).run();
    }
    if (role) {
      await putRecord(db, "user_roles", userId, { user_id: userId, role });
    }
    if (action === "approve") {
      const current = await readRecord(db, "profiles", userId);
      if (current?.["status"] === "suspended") {
        await patchRecord(db, "profiles", userId, { status: "active" });
      }
    }
    if (permissions) {
      const currentRole = (role ?? (await readRecord(db, "user_roles", userId))?.["role"]) as AppRole | null;
      const normalized = normalizeModulePermissions(currentRole ?? null, permissions);
      for (const module of portalModules) {
        await putRecord(db, "user_module_permissions", `${userId}:${module}`, {
          user_id: userId,
          module,
          allowed: normalized[module],
        });
      }
    }
    await logAdminAction(db, actor, action === "approve" ? "user_approved" : "user_updated", userId, {
      ...(displayName ? { display_name: displayName } : {}),
      ...(role ? { to: role } : {}),
    });
    return json({ success: true });
  }

  if (request.method === "DELETE") {
    let payload: unknown;
    try {
      payload = await request.json();
    } catch {
      return json({ error: "درخواست حذف کاربر معتبر نیست." }, 400);
    }
    const parsed = deleteUserSchema.safeParse(payload);
    if (!parsed.success) return json({ error: "شناسهٔ کاربر معتبر نیست." }, 400);
    const { userId } = parsed.data;
    if (userId === actor.id) return json({ error: "مدیر ارشد نمی‌تواند حساب خودش را حذف کند." }, 409);

    const target = await db
      .prepare("SELECT id, email FROM users WHERE id = ?")
      .bind(userId)
      .first<{ id: string; email: string }>();
    if (!target) return json({ error: "کاربر موردنظر پیدا نشد." }, 404);

    const targetRole = (await readRecord(db, "user_roles", userId))?.["role"];
    if (targetRole === "admin") {
      const admins = await db
        .prepare("SELECT id FROM records WHERE table_name = 'user_roles' AND json_extract(data, '$.role') = 'admin'")
        .all<{ id: string }>();
      let otherActiveAdmin = false;
      for (const row of admins.results ?? []) {
        if (row.id === userId) continue;
        const otherProfile = await readRecord(db, "profiles", row.id);
        if (otherProfile?.["status"] !== "suspended") {
          otherActiveAdmin = true;
          break;
        }
      }
      if (!otherActiveAdmin) return json({ error: "حذف آخرین مدیر ارشد ممکن نیست." }, 409);
    }

    const profile = await readRecord(db, "profiles", userId);
    await logAdminAction(db, actor, "user_access_revoked", userId, { email: target.email });
    await db.batch([
      db.prepare("DELETE FROM users WHERE id = ?").bind(userId),
      db.prepare("DELETE FROM sessions WHERE user_id = ?").bind(userId),
      db.prepare("DELETE FROM records WHERE json_extract(data, '$.user_id') = ?").bind(userId),
      db.prepare("DELETE FROM records WHERE table_name = 'profiles' AND id = ?").bind(userId),
    ]);
    const avatarPath = profile?.["avatar_path"];
    if (typeof avatarPath === "string" && avatarPath) {
      const { FILES } = await bindings();
      await FILES.delete(`profile-photos/${avatarPath}`);
    }
    return json({ success: true });
  }

  return json({ error: "روش درخواست پشتیبانی نمی‌شود." }, 405);
}

