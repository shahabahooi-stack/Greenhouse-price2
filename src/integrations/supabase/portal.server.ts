import { createClient, type User } from "@supabase/supabase-js";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Database } from "@/integrations/supabase/types";
import {
  appRoles,
  canAccessModule,
  defaultModulePermissions,
  defaultRecordPermissions,
  isAccessModule,
  normalizeModulePermissions,
  portalModules,
  type AppRole,
} from "@/integrations/supabase/roles";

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

const updateUserSchema = z.object({
  userId: z.string().uuid(),
  role: z.enum(appRoles).optional(),
  displayName: z.string().trim().min(1).max(100).optional(),
  permissions: z.record(z.enum(portalModules), z.boolean()).optional(),
  recordPermissions: z
    .record(
      z.enum(portalModules),
      z.object({ edit: z.boolean(), delete: z.boolean() }),
    )
    .optional(),
  action: z.enum(["approve", "reset_password", "suspend", "activate"]).optional(),
});
const deleteUserSchema = z.object({ userId: z.string().uuid() });

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function getSupabaseCredentials() {
  const url = process.env["SUPABASE_URL"];
  const publishableKey = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !publishableKey) throw new Error("Supabase authentication configuration is missing.");
  return { url, publishableKey };
}

export async function handlePortalLogin(request: Request) {
  if (Number(request.headers.get("content-length") ?? 0) > 2_000) {
    return json({ error: "اطلاعات ورود بیش از حد مجاز است." }, 413);
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return json({ error: "اطلاعات ورود معتبر نیست." }, 400);
  }

  if (
    typeof payload === "object" &&
    payload !== null &&
    "action" in payload &&
    payload.action === "register"
  ) {
    const parsedRegistration = registrationSchema.safeParse(payload);
    if (!parsedRegistration.success) {
      return json({ error: "نام، نام کاربری، ایمیل، واحد درخواستی و رمز عبور را بررسی کنید." }, 400);
    }

    const { email, username, displayName, requestedRole, password } = parsedRegistration.data;
    const [emailLookup, usernameLookup] = await Promise.all([
      supabaseAdmin.from("profiles").select("user_id").eq("email", email).maybeSingle(),
      supabaseAdmin.from("profiles").select("user_id").eq("username", username).maybeSingle(),
    ]);
    if (emailLookup.error || usernameLookup.error) {
      console.error(
        "Unable to check for an existing portal registration.",
        emailLookup.error ?? usernameLookup.error,
      );
      return json({ error: "بررسی اطلاعات ثبت‌نام ممکن نیست." }, 503);
    }
    if (emailLookup.data || usernameLookup.data) {
      return json({ error: "ایمیل یا نام کاربری قبلاً ثبت شده است." }, 409);
    }

    const { data: created, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { username, display_name: displayName, requested_role: requestedRole },
    });
    if (createError || !created.user) {
      console.error("Unable to create a pending portal registration.", createError);
      if (createError) {
        const errorText = [createError.name, createError.message, createError.code]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (["weak", "easy to guess", "pwned"].some((phrase) => errorText.includes(phrase))) {
          return json({
            error: "رمز عبور انتخابی ضعیف یا قابل حدس است. لطفاً رمزی قوی‌تر (حداقل ۸ کاراکتر شامل حروف بزرگ و کوچک انگلیسی و اعداد) انتخاب کنید.",
          }, 400);
        }
        if (
          errorText.includes("already registered") ||
          errorText.includes("already exists") ||
          errorText.includes("email_exists") ||
          errorText.includes("duplicate email")
        ) {
          return json({ error: "این ایمیل قبلاً در سامانه ثبت شده است." }, 409);
        }
        return json({ error: createError.message }, createError.status || 502);
      }
      return json({ error: "ثبت درخواست عضویت کامل نشد." }, 502);
    }

    const { error: profileError } = await supabaseAdmin.from("profiles").insert({
      user_id: created.user.id,
      email,
      username,
      display_name: displayName,
    });
    if (profileError) {
      console.error("Unable to create the pending portal profile.", profileError);
      const { error: rollbackError } = await supabaseAdmin.auth.admin.deleteUser(created.user.id);
      if (rollbackError) console.error("Unable to roll back the incomplete registration.", rollbackError);
      return json({ error: "ثبت درخواست عضویت کامل نشد." }, 503);
    }

    return json({
      success: true,
      message: "درخواست عضویت شما با موفقیت ثبت شد. دسترسی شما پس از تأیید مدیر سامانه فعال خواهد شد.",
    }, 201);
  }

  if (
    typeof payload === "object" &&
    payload !== null &&
    "action" in payload &&
    payload.action === "forgot_password"
  ) {
    const identifier =
      "identifier" in payload && typeof payload.identifier === "string"
        ? payload.identifier.trim()
        : "";
    if (!identifier) {
      return json({ error: "نام کاربری یا ایمیل کاری خود را وارد کنید." }, 400);
    }

    let targetEmail = identifier.toLowerCase();
    if (!targetEmail.includes("@")) {
      const { data: profile, error: profileError } = await supabaseAdmin
        .from("profiles")
        .select("email")
        .eq("username", targetEmail)
        .maybeSingle();
      if (profileError) {
        console.error("Unable to resolve the username for password recovery.", profileError);
        return json({ error: "بررسی مشخصات کاربر موقتاً ممکن نیست." }, 503);
      }
      if (!profile) {
        return json({ error: "کاربری با این مشخصات یافت نشد." }, 404);
      }
      targetEmail = profile.email;
    }

    const origin = request.headers.get("origin") || "https://sazman.kiankesht.com";
    const { error: resetError } = await supabaseAdmin.auth.resetPasswordForEmail(targetEmail, {
      redirectTo: `${origin}/login`,
    });
    if (resetError) {
      console.error("Unable to send a portal password recovery email.", resetError);
      return json({
        error: "ارسال ایمیل بازیابی با خطا مواجه شد؛ لطفاً با مدیر سامانه تماس بگیرید.",
      }, 502);
    }
    return json({
      success: true,
      message: "پیوند بازیابی رمز عبور ارسال شد. لطفاً ایمیل خود (و پوشه Spam) را بررسی کنید.",
    });
  }

  const parsed = credentialsSchema.safeParse(payload);
  if (!parsed.success) return json({ error: "نام کاربری یا رمز عبور معتبر نیست." }, 400);

  const { identifier, password } = parsed.data;
  const { url, publishableKey } = getSupabaseCredentials();
  let email = identifier.toLowerCase();

  if (!email.includes("@")) {
    const { data: profile, error } = await supabaseAdmin
      .from("profiles")
      .select("email")
      .eq("username", email)
      .maybeSingle();
    if (error) {
      console.error("Unable to resolve the username for login.", error);
      return json({ error: "بررسی اطلاعات ورود موقتاً ممکن نیست." }, 503);
    }
    if (!profile) return json({ error: "نام کاربری یا رمز عبور نادرست است." }, 401);
    email = profile.email;
  }

  const authClient = createClient<Database>(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await authClient.auth.signInWithPassword({ email, password });
  if (error || !data.session) return json({ error: "نام کاربری یا رمز عبور نادرست است." }, 401);

  const { data: assignment, error: roleError } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", data.user.id)
    .maybeSingle();
  if (roleError) {
    console.error("Unable to check approval status during login.", roleError);
    return json({ error: "بررسی وضعیت تأیید حساب ممکن نیست." }, 503);
  }
  const { data: profileStatus, error: profileStatusError } = await supabaseAdmin
    .from("profiles")
    .select("status")
    .eq("user_id", data.user.id)
    .maybeSingle();
  if (profileStatusError) {
    console.error("Unable to check the portal account status during login.", profileStatusError);
    return json({ error: "وضعیت حساب کاربری بررسی نشد." }, 503);
  }
  if (profileStatus?.status === "suspended") {
    return json({ error: "دسترسی این حساب توسط مدیر سامانه تعلیق شده است." }, 403);
  }
  if (!assignment) {
    return json({
      error: "حساب شما در انتظار تأیید مدیر سامانه است.",
      pendingApproval: true,
    }, 403);
  }

  const { error: auditError } = await supabaseAdmin.from("activity_logs").insert({
    actor_id: data.user.id,
    actor_email: data.user.email ?? email,
    action: "login",
    entity_type: "user",
    entity_id: data.user.id,
  });
  if (auditError) console.error("Unable to record the portal login event.", auditError);

  return json({
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token,
  });
}

type Authorization = { ok: true; user: User; role: AppRole } | { ok: false; response: Response };

export async function authorizePortalUser(request: Request): Promise<Authorization> {
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (!token) return { ok: false, response: json({ error: "ابتدا وارد سامانه شوید." }, 401) };

  const { data: userData, error: userError } = await supabaseAdmin.auth.getUser(token);
  if (userError || !userData.user) {
    return { ok: false, response: json({ error: "نشست معتبر نیست؛ دوباره وارد شوید." }, 401) };
  }

  const { data: profile, error: profileError } = await supabaseAdmin
    .from("profiles")
    .select("status")
    .eq("user_id", userData.user.id)
    .maybeSingle();
  if (profileError) {
    console.error("Unable to check the portal account status.", profileError);
    return { ok: false, response: json({ error: "وضعیت حساب کاربری بررسی نشد." }, 503) };
  }
  if (!profile || profile.status === "suspended") {
    return {
      ok: false,
      response: json({ error: "دسترسی این حساب فعال نیست." }, 403),
    };
  }

  const { data: assignment, error: roleError } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", userData.user.id)
    .maybeSingle();
  if (roleError) {
    console.error("Unable to read the user's portal role.", roleError);
    return { ok: false, response: json({ error: "بررسی دسترسی سامانه ممکن نیست." }, 503) };
  }
  if (!assignment) {
    return {
      ok: false,
      response: json({ error: "برای این حساب نقش سازمانی تعریف نشده است." }, 403),
    };
  }

  return { ok: true, user: userData.user, role: assignment.role };
}

async function authorizePortalAdmin(request: Request): Promise<Authorization> {
  const authorization = await authorizePortalUser(request);
  if (!authorization.ok) return authorization;
  if (authorization.role !== "admin") {
    return {
      ok: false,
      response: json({ error: "این بخش فقط برای مدیر ارشد در دسترس است." }, 403),
    };
  }
  return authorization;
}

async function hasOtherAdmin(userId: string) {
  const { data: admins, error: roleError } = await supabaseAdmin
    .from("user_roles")
    .select("user_id")
    .eq("role", "admin")
    .neq("user_id", userId);
  if (roleError) {
    console.error("Unable to check for another portal administrator.", roleError);
    throw new Error("وضعیت مدیران دیگر بررسی نشد.");
  }
  if (!admins?.length) return false;
  const { data: activeAdmins, error: profileError } = await supabaseAdmin
    .from("profiles")
    .select("user_id")
    .in("user_id", admins.map((admin) => admin.user_id))
    .eq("status", "active")
    .limit(1);
  if (profileError) {
    console.error("Unable to check active portal administrators.", profileError);
    throw new Error("وضعیت مدیران دیگر بررسی نشد.");
  }
  return (activeAdmins?.length ?? 0) > 0;
}

async function logAdminAction(
  actor: User,
  action: string,
  entityId: string,
  details: Database["public"]["Tables"]["activity_logs"]["Insert"]["details"],
) {
  const { error } = await supabaseAdmin.from("activity_logs").insert({
    actor_id: actor.id,
    actor_email: actor.email ?? "",
    action,
    entity_type: "user",
    entity_id: entityId,
    details: details ?? {},
  });
  if (error) {
    console.error("Unable to persist the user-management audit entry.", error);
    throw new Error("تغییر ثبت شد اما رویداد ممیزی ذخیره نشد.");
  }
}

export async function handleAdminUsers(request: Request) {
  const authorization = await authorizePortalAdmin(request);
  if (!authorization.ok) return authorization.response;

  if (request.method === "GET") {
    const [
      { data: profiles, error: profileError },
      { data: roles, error: rolesError },
      { data: permissionRows, error: permissionError },
    ] =
      await Promise.all([
        supabaseAdmin
          .from("profiles")
          .select("user_id,email,username,display_name,created_at,status,avatar_path")
          .order("created_at", { ascending: false }),
        supabaseAdmin.from("user_roles").select("user_id,role"),
        supabaseAdmin
          .from("user_module_permissions")
          .select("user_id,module,allowed,can_edit,can_delete"),
      ]);
    if (profileError || rolesError || permissionError) {
      console.error(
        "Unable to load portal user records.",
        profileError ?? rolesError ?? permissionError,
      );
      return json({ error: "فهرست کاربران بارگیری نشد." }, 503);
    }
    const roleByUser = new Map(roles.map((item) => [item.user_id, item.role]));
    const permissionsByUser = new Map<
      string,
      Map<string, { allowed: boolean; can_edit: boolean; can_delete: boolean }>
    >();
    for (const permission of permissionRows ?? []) {
      const current =
        permissionsByUser.get(permission.user_id) ??
        new Map<string, { allowed: boolean; can_edit: boolean; can_delete: boolean }>();
      if (isAccessModule(permission.module)) {
        current.set(permission.module, {
          allowed: permission.allowed,
          can_edit: permission.can_edit,
          can_delete: permission.can_delete,
        });
      }
      permissionsByUser.set(permission.user_id, current);
    }
    const users: {
      user_id: string;
      email: string;
      username: string;
      display_name: string;
      created_at: string;
      status: "active" | "suspended";
      avatar_path: string | null;
      role: AppRole | null;
      requested_role: AppRole | null;
      permissions: ReturnType<typeof defaultModulePermissions>;
      recordPermissions: ReturnType<typeof defaultRecordPermissions>;
    }[] = profiles.map((profile) => {
      const role = roleByUser.get(profile.user_id) ?? null;
      const permissions = defaultModulePermissions(role);
      const recordPermissions = defaultRecordPermissions();
      const saved = permissionsByUser.get(profile.user_id);
      if (saved && role !== "admin") {
        for (const module of portalModules) {
          const row = saved.get(module);
          if (!row) continue;
          permissions[module] = row.allowed && canAccessModule(role, module);
          recordPermissions[module] = {
            edit: row.can_edit && permissions[module],
            delete: row.can_delete && permissions[module],
          };
        }
      }
      return {
        ...profile,
        status: z.enum(["active", "suspended"]).parse(profile.status),
        role,
        requested_role: null,
        permissions,
        recordPermissions,
      };
    });
    const pendingUsers = users.filter((user) => user.role === null);
    const pendingMetadata = await Promise.all(
      pendingUsers.map(async (user) => {
        const { data, error } = await supabaseAdmin.auth.admin.getUserById(user.user_id);
        if (error) {
          console.error("Unable to read a pending user's requested role.", error);
          return { userId: user.user_id, error };
        }
        const requestedRole = data.user?.user_metadata?.["requested_role"];
        return {
          userId: user.user_id,
          role:
            typeof requestedRole === "string"
              ? appRoles.find((role) => role !== "admin" && role === requestedRole) ?? null
              : null,
        };
      }),
    );
    if (pendingMetadata.some((result) => "error" in result)) {
      return json({ error: "جزئیات درخواست‌های عضویت بارگیری نشد." }, 503);
    }
    const requestedRoleByUser = new Map<string, AppRole | null>();
    for (const result of pendingMetadata) {
      if ("role" in result) requestedRoleByUser.set(result.userId, result.role);
    }
    for (const user of pendingUsers) {
      user.requested_role = requestedRoleByUser.get(user.user_id) ?? null;
    }
    return json({
      users,
      approvedUsers: users.filter((user) => user.role !== null),
      pendingRequests: users.filter((user) => user.role === null),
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
    const { userId, role, displayName, permissions, recordPermissions, action } = parsed.data;
    if (action === "reset_password") {
      const { data: profile, error: profileError } = await supabaseAdmin
        .from("profiles")
        .select("email")
        .eq("user_id", userId)
        .maybeSingle();
      if (profileError) {
        console.error("Unable to read the target user's email for recovery.", profileError);
        return json({ error: "ایمیل کاربر خوانده نشد." }, 503);
      }
      if (!profile) return json({ error: "کاربر موردنظر پیدا نشد." }, 404);
      const { error: recoveryError } = await supabaseAdmin.auth.resetPasswordForEmail(profile.email);
      if (recoveryError) {
        console.error("Unable to send a portal password recovery email.", recoveryError);
        return json({ error: "ارسال ایمیل بازیابی رمز عبور انجام نشد." }, 502);
      }
      await logAdminAction(authorization.user, "password_recovery_sent", userId, {});
      return json({ success: true });
    }

    if (action === "suspend" || action === "activate") {
      if (action === "suspend" && userId === authorization.user.id) {
        return json({ error: "مدیر ارشد نمی‌تواند حساب خودش را تعلیق کند." }, 409);
      }
      const { data: targetRole, error: targetRoleError } = await supabaseAdmin
        .from("user_roles")
        .select("role")
        .eq("user_id", userId)
        .maybeSingle();
      if (targetRoleError) {
        console.error("Unable to read the target role before changing account status.", targetRoleError);
        return json({ error: "نقش کاربر پیش از تغییر وضعیت خوانده نشد." }, 503);
      }
      if (action === "suspend" && targetRole?.role === "admin") {
        try {
          if (!(await hasOtherAdmin(userId))) {
            return json({ error: "تعلیق آخرین مدیر ارشد ممکن نیست." }, 409);
          }
        } catch {
          return json({ error: "وضعیت مدیران دیگر بررسی نشد." }, 503);
        }
      }
      const status = action === "suspend" ? "suspended" : "active";
      const { data: updatedProfile, error: statusError } = await supabaseAdmin
        .from("profiles")
        .update({ status })
        .eq("user_id", userId)
        .select("user_id")
        .maybeSingle();
      if (statusError) {
        console.error("Unable to change a portal user's account status.", statusError);
        return json({ error: "تغییر وضعیت حساب کاربر ذخیره نشد." }, 503);
      }
      if (!updatedProfile) return json({ error: "کاربر موردنظر پیدا نشد." }, 404);
      await logAdminAction(
        authorization.user,
        action === "suspend" ? "user_suspended" : "user_activated",
        userId,
        { status },
      );
      return json({ success: true });
    }

    if (!role && !displayName && !permissions && !recordPermissions) {
      return json({ error: "برای ویرایش، نام، نقش یا دسترسی کاربر را مشخص کنید." }, 400);
    }
    if (userId === authorization.user.id && role && role !== "admin") {
      return json({ error: "نقش مدیر ارشد خودتان را نمی‌توانید حذف کنید." }, 409);
    }

    const { data: profile, error: profileError } = await supabaseAdmin
      .from("profiles")
      .select("user_id,status")
      .eq("user_id", userId)
      .maybeSingle();
    if (profileError) {
      console.error("Unable to read the target portal profile.", profileError);
      return json({ error: "اطلاعات کاربر خوانده نشد." }, 503);
    }
    if (!profile) return json({ error: "کاربر موردنظر پیدا نشد." }, 404);

    const { data: target, error: targetError } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .maybeSingle();
    if (targetError) {
      console.error("Unable to read the target user's role.", targetError);
      return json({ error: "نقش فعلی کاربر خوانده نشد." }, 503);
    }
    if (displayName) {
      const { error } = await supabaseAdmin
        .from("profiles")
        .update({ display_name: displayName })
        .eq("user_id", userId);
      if (error) {
        console.error("Unable to update a portal user's display name.", error);
        return json({ error: "نام کاربر ذخیره نشد." }, 503);
      }
    }
    if (role) {
      const result = target
        ? await supabaseAdmin
            .from("user_roles")
            .update({ role, updated_at: new Date().toISOString() })
            .eq("user_id", userId)
        : await supabaseAdmin.from("user_roles").insert({ user_id: userId, role });
      if (result.error) {
        console.error("Unable to assign a portal user's role.", result.error);
        return json({ error: "تغییر نقش ذخیره نشد." }, 503);
      }
    }
    if (action === "approve" && profile.status !== "active") {
      const { error: statusError } = await supabaseAdmin
        .from("profiles")
        .update({ status: "active" })
        .eq("user_id", userId);
      if (statusError) {
        console.error("Unable to activate an approved portal user.", statusError);
        return json({ error: "حساب تأییدشده فعال نشد." }, 503);
      }
    }
    const effectiveRole = role ?? target?.role ?? null;
    const normalizedPermissions = normalizeModulePermissions(
      effectiveRole,
      permissions ?? defaultModulePermissions(effectiveRole),
    );
    const normalizedRecordPermissions = defaultRecordPermissions();
    if (recordPermissions && effectiveRole !== "admin") {
      for (const module of portalModules) {
        const moduleRecordPermissions = recordPermissions[module] ?? { edit: false, delete: false };
        normalizedRecordPermissions[module] = {
          edit: normalizedPermissions[module] && moduleRecordPermissions.edit,
          delete: normalizedPermissions[module] && moduleRecordPermissions.delete,
        };
      }
    }
    if (permissions || recordPermissions) {
      const rows = portalModules.map((module) => ({
        user_id: userId,
        module,
        allowed: normalizedPermissions[module],
        can_edit: normalizedRecordPermissions[module].edit,
        can_delete: normalizedRecordPermissions[module].delete,
        updated_at: new Date().toISOString(),
      }));
      const { error: permissionWriteError } = await supabaseAdmin
        .from("user_module_permissions")
        .upsert(rows, { onConflict: "user_id,module" });
      if (permissionWriteError) {
        console.error("Unable to save per-user portal module permissions.", permissionWriteError);
        return json({ error: "دسترسی‌های فردی ذخیره نشدند؛ سایر تغییرات را بررسی کنید." }, 503);
      }
    }

    await logAdminAction(authorization.user, action === "approve" ? "user_approved" : "user_updated", userId, {
      ...(target?.role ? { from: target.role } : {}),
      ...(role ? { to: role } : {}),
      ...(displayName ? { display_name: displayName } : {}),
      ...(permissions
        ? {
            permissions: portalModules.map((module) => ({
              module,
              allowed:
                (role ?? target?.role) === "admin" ||
                (permissions[module] &&
                  canAccessModule(role ?? target?.role ?? null, module)),
            })),
          }
        : {}),
      ...(recordPermissions
        ? {
            record_permissions: portalModules.map((module) => ({
              module,
              edit: normalizedPermissions[module] && normalizedRecordPermissions[module].edit,
              delete: normalizedPermissions[module] && normalizedRecordPermissions[module].delete,
            })),
          }
        : {}),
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
    if (userId === authorization.user.id) {
      return json({ error: "مدیر ارشد نمی‌تواند حساب خودش را حذف کند." }, 409);
    }

    const { data: profile, error: profileError } = await supabaseAdmin
      .from("profiles")
      .select("email,avatar_path")
      .eq("user_id", userId)
      .maybeSingle();
    if (profileError) {
      console.error("Unable to read the target user before deletion.", profileError);
      return json({ error: "اطلاعات کاربر خوانده نشد." }, 503);
    }
    if (!profile) return json({ error: "کاربر موردنظر پیدا نشد." }, 404);

    const { data: targetRole, error: targetRoleError } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .maybeSingle();
    if (targetRoleError) {
      console.error("Unable to read the target role before deletion.", targetRoleError);
      return json({ error: "نقش کاربر پیش از حذف خوانده نشد." }, 503);
    }
    if (targetRole?.role === "admin") {
      try {
        if (!(await hasOtherAdmin(userId))) {
          return json({ error: "حذف آخرین مدیر ارشد ممکن نیست." }, 409);
        }
      } catch {
        return json({ error: "وضعیت مدیران دیگر بررسی نشد." }, 503);
      }
    }

    await logAdminAction(authorization.user, "user_access_revoked", userId, {
      email: profile.email,
    });
    const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(userId);
    if (deleteError) {
      console.error("Unable to delete a portal user.", deleteError);
      return json({ error: "حذف دسترسی کاربر انجام نشد." }, 503);
    }
    if (profile.avatar_path) {
      const { error: photoDeleteError } = await supabaseAdmin.storage
        .from("profile-photos")
        .remove([profile.avatar_path]);
      if (photoDeleteError) {
        console.error("Unable to clean up a deleted portal user's profile photo.", photoDeleteError);
        return json({ error: "حساب کاربر حذف شد، اما پاک‌سازی تصویر پرسنلی انجام نشد." }, 503);
      }
    }
    return json({ success: true });
  }

  return json({ error: "روش درخواست پشتیبانی نمی‌شود." }, 405);
}
