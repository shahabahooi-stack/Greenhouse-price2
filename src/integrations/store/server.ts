/**
 * Storage backend for the Kian Kesht portal.
 *
 * Every record lives in the site's own D1 database (binding `DB`) and every uploaded
 * file lives in the site's own R2 bucket (binding `FILES`). Records are stored as
 * JSON documents keyed by table + id, which keeps the portal schema flexible without
 * a database migration for each new column the workdesk introduces.
 */

export type StoreBindings = {
  DB: D1Like;
  FILES: R2Like;
  REALTIME?: unknown;
};

type D1Result<T = Record<string, unknown>> = {
  results?: T[];
  success: boolean;
  meta?: { changes?: number };
};

type D1Statement = {
  bind: (...values: unknown[]) => D1Statement;
  all: <T = Record<string, unknown>>() => Promise<D1Result<T>>;
  first: <T = Record<string, unknown>>() => Promise<T | null>;
  run: () => Promise<D1Result>;
};

export type D1Like = {
  prepare: (sql: string) => D1Statement;
  batch: (statements: D1Statement[]) => Promise<D1Result[]>;
  exec: (sql: string) => Promise<unknown>;
};

export type R2ObjectLike = {
  body: ReadableStream | null;
  size: number;
  httpMetadata?: { contentType?: string };
  customMetadata?: Record<string, string>;
};

export type R2Like = {
  get: (key: string) => Promise<R2ObjectLike | null>;
  put: (
    key: string,
    value: ArrayBuffer | ReadableStream | string,
    options?: { httpMetadata?: { contentType?: string }; customMetadata?: Record<string, string> },
  ) => Promise<unknown>;
  delete: (key: string | string[]) => Promise<unknown>;
};

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  username TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  requested_role TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS records (
  table_name TEXT NOT NULL,
  id TEXT NOT NULL,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (table_name, id)
);
CREATE INDEX IF NOT EXISTS records_table_created_idx ON records (table_name, created_at DESC);
CREATE INDEX IF NOT EXISTS records_table_updated_idx ON records (table_name, updated_at DESC);
CREATE INDEX IF NOT EXISTS staff_chat_conversation_created_idx ON records (table_name, json_extract(data, '$.conversation_key'), created_at DESC);
CREATE TABLE IF NOT EXISTS counters (
  name TEXT PRIMARY KEY,
  value INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS presence (
  user_id TEXT PRIMARY KEY,
  last_seen TEXT NOT NULL
);
`;

let schemaReady: Promise<void> | undefined;

export async function envValue(name: string): Promise<string | null> {
  let env: Record<string, unknown> | undefined;
  try {
    const specifier = "cloudflare:workers";
    const cloudflare = (await import(/* @vite-ignore */ specifier)) as { env?: Record<string, unknown> };
    env = cloudflare.env;
  } catch {
    env = undefined;
  }
  env = env ?? (process.env as unknown as Record<string, unknown>);
  const value = env?.[name];
  return typeof value === "string" && value ? value : null;
}

export async function realtimeBinding(): Promise<unknown> {
  let env: Record<string, unknown> | undefined;
  try {
    const specifier = "cloudflare:workers";
    const cloudflare = (await import(/* @vite-ignore */ specifier)) as { env?: Record<string, unknown> };
    env = cloudflare.env;
  } catch {
    env = undefined;
  }
  env = env ?? (process.env as unknown as Record<string, unknown>);
  return env?.["REALTIME"] ?? null;
}

export async function bindings(): Promise<StoreBindings> {
  const globalScope = globalThis as unknown as {
    __kkBindings?: StoreBindings;
  };
  if (globalScope.__kkBindings) return globalScope.__kkBindings;

  let env: Record<string, unknown> | undefined;
  try {
    const specifier = "cloudflare:workers";
    const cloudflare = (await import(/* @vite-ignore */ specifier)) as {
      env?: Record<string, unknown>;
    };
    env = cloudflare.env;
  } catch {
    env = undefined;
  }
  env = env ?? (process.env as unknown as Record<string, unknown>);
  const DB = env["DB"] as D1Like | undefined;
  const FILES = env["FILES"] as R2Like | undefined;
  if (!DB || !FILES) {
    throw new Error("فضای ذخیره‌سازی سایت در دسترس نیست (D1/R2 تنظیم نشده است).");
  }
  const resolved: StoreBindings = { DB, FILES, REALTIME: env["REALTIME"] };
  globalScope.__kkBindings = resolved;
  return resolved;
}

export async function ensureSchema(db: D1Like): Promise<void> {
  if (!schemaReady) {
    // D1 `exec` splits on newlines, so each statement is prepared on its own.
    const statements = SCHEMA.split(";")
      .map((statement) => statement.trim())
      .filter((statement) => statement.length > 0);
    schemaReady = db
      .batch(statements.map((statement) => db.prepare(statement)))
      .then(() => undefined);
  }
  try {
    await schemaReady;
  } catch (error) {
    schemaReady = undefined;
    throw error;
  }
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export function nowIso(): string {
  return new Date().toISOString();
}

/* ---------------------------------------------------------------- passwords */

const PASSWORD_ITERATIONS = 100_000;

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

async function derive(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, [
    "deriveBits",
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: salt as unknown as BufferSource, iterations, hash: "SHA-256" },
    key,
    256,
  );
  return new Uint8Array(bits);
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derive(password, salt, PASSWORD_ITERATIONS);
  return `pbkdf2$${PASSWORD_ITERATIONS}$${toBase64(salt)}$${toBase64(hash)}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, iterations, salt, hash] = stored.split("$");
  if (scheme !== "pbkdf2" || !iterations || !salt || !hash) return false;
  const derived = await derive(password, fromBase64(salt), Number(iterations));
  const expected = fromBase64(hash);
  if (expected.length !== derived.length) return false;
  let difference = 0;
  for (let index = 0; index < expected.length; index += 1) {
    difference |= (expected[index] ?? 0) ^ (derived[index] ?? 0);
  }
  return difference === 0;
}

export function randomPassword(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
}

/* ----------------------------------------------------------------- sessions */

export const SESSION_COOKIE = "kk_session";
const SESSION_DAYS = 30;

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

export async function createSessionCookie(
  request: Request,
  userId: string,
  extra: Record<string, string> = {},
): Promise<string> {
  const token = toBase64(crypto.getRandomValues(new Uint8Array(32)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  const tokenHash = await sha256Hex(token);
  const { DB } = await bindings();
  const createdAt = nowIso();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000).toISOString();
  await DB.prepare("INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)")
    .bind(tokenHash, userId, createdAt, expiresAt)
    .run();
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${secure}`;
}

export function clearSessionCookie(): string {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export type StoreUser = {
  id: string;
  email: string;
  username: string;
  display_name: string;
  status: "active" | "suspended";
  requested_role: string | null;
  created_at: string;
  role: string | null;
  avatar_path: string | null;
};

export async function currentUser(request: Request, db?: D1Like): Promise<StoreUser | null> {
  const token = readCookie(request, SESSION_COOKIE);
  if (!token) return null;
  const database = db ?? (await bindings()).DB;
  const tokenHash = await sha256Hex(token);
  const session = await database
    .prepare("SELECT user_id, expires_at FROM sessions WHERE token_hash = ?")
    .bind(tokenHash)
    .first<{ user_id: string; expires_at: string }>();
  if (!session) return null;
  if (session.expires_at < nowIso()) {
    await database.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(tokenHash).run();
    return null;
  }
  return loadUser(database, session.user_id);
}

export async function loadUser(db: D1Like, userId: string): Promise<StoreUser | null> {
  const account = await db
    .prepare(
      "SELECT id, email, username, display_name, requested_role, created_at FROM users WHERE id = ?",
    )
    .bind(userId)
    .first<{
      id: string;
      email: string;
      username: string;
      display_name: string;
      requested_role: string | null;
      created_at: string;
    }>();
  if (!account) return null;
  const profile = await db
    .prepare("SELECT data FROM records WHERE table_name = 'profiles' AND id = ?")
    .bind(userId)
    .first<{ data: string }>();
  const profileData = profile ? (JSON.parse(profile.data) as Record<string, unknown>) : {};
  const roleRow = await db
    .prepare("SELECT data FROM records WHERE table_name = 'user_roles' AND id = ?")
    .bind(userId)
    .first<{ data: string }>();
  const roleData = roleRow ? (JSON.parse(roleRow.data) as Record<string, unknown>) : {};
  return {
    id: account.id,
    email: account.email,
    username: account.username,
    display_name: account.display_name,
    status: profileData["status"] === "suspended" ? "suspended" : "active",
    requested_role: account.requested_role,
    created_at: account.created_at,
    role: typeof roleData["role"] === "string" ? roleData["role"] : null,
    avatar_path: typeof profileData["avatar_path"] === "string" ? profileData["avatar_path"] : null,
  };
}

export function userMetadata(user: StoreUser): Record<string, string> {
  const metadata: Record<string, string> = {
    username: user.username,
    display_name: user.display_name,
    full_name: user.display_name,
  };
  if (user.requested_role) metadata["requested_role"] = user.requested_role;
  return metadata;
}

export function sessionPayload(user: StoreUser) {
  return {
    access_token: "session",
    refresh_token: "session",
    token_type: "bearer",
    expires_at: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * SESSION_DAYS,
    user: {
      id: user.id,
      email: user.email,
      user_metadata: userMetadata(user),
      created_at: user.created_at,
    },
  };
}

/* -------------------------------------------------------------- data access */

export type Filter = {
  col: string;
  op: "eq" | "neq" | "in" | "gt" | "gte" | "lt" | "lte" | "like" | "is";
  value: unknown;
  not?: boolean;
};

export type QueryRequest = {
  table: string;
  action: "select" | "insert" | "update" | "delete" | "upsert";
  columns?: string;
  filters?: Filter[];
  order?: { col: string; ascending: boolean }[];
  limit?: number;
  rows?: Record<string, unknown>[];
  patch?: Record<string, unknown>;
  onConflict?: string;
  head?: boolean;
  count?: boolean;
  single?: "one" | "maybe" | null;
};

export type QueryResult = {
  data: unknown;
  error: { message: string; code?: string } | null;
  count?: number | null;
};

const TABLES = new Set([
  "profiles",
  "user_roles",
  "user_module_permissions",
  "password_reset_requests",
  "projects",
  "project_contracts",
  "payment_milestones",
  "project_transactions",
  "company_expenses",
  "site_daily_logs",
  "shipping_manifests",
  "shared_prices",
  "suppliers",
  "supplier_quotes",
  "official_letters",
  "letter_recipients",
  "letter_number_counters",
  "referrals",
  "desk_tasks",
  "results",
  "follow_ups",
  "follow_up_logs",
  "comments",
  "chain_summaries",
  "notifications",
  "personal_notes",
  "user_preferences",
  "workdesk_permissions",
  "user_substitutes",
  "org_units",
  "staff_chat_messages",
  "activity_logs",
    "attendance_records",
  "attendance_logs",
  "employee_attendance_settings",
  "leave_requests",
  "leave_policies",
  "invoice_number_counters",
  "sales_invoices",
  "proforma_drafts",
  "sent_proformas",
  "calculator_specs",
  "ai_review_gateway_state",
]);

const ALL_STAFF = null;

type Policy = { read: readonly string[] | null; write: readonly string[] | null; adminOnlyDelete?: boolean };

const POLICIES: Record<string, Policy> = {
  profiles: { read: ALL_STAFF, write: ALL_STAFF },
  user_roles: { read: ALL_STAFF, write: ["admin"] },
  user_module_permissions: { read: ALL_STAFF, write: ["admin"] },
  // درخواست‌های فراموشی رمز از صفحهٔ ورود؛ فقط مدیر آن‌ها را می‌بیند.
  password_reset_requests: { read: ["admin"], write: ["admin"] },
  activity_logs: { read: ["admin"], write: ["admin"] },
  shared_prices: { read: ALL_STAFF, write: ["admin"] },
  projects: { read: ALL_STAFF, write: ["admin", "sales"] },
  project_contracts: { read: ["admin", "sales", "accountant"], write: ["admin", "sales", "accountant"] },
  payment_milestones: { read: ["admin", "sales", "accountant"], write: ["admin", "sales", "accountant"] },
  project_transactions: { read: ["admin", "sales", "accountant"], write: ["admin", "sales", "accountant"] },
  // هزینه‌های جاری شرکت (غیرپروژه): اجاره، حقوق، ارگان‌ها، دفتر و مانند آن.
  company_expenses: { read: ["admin", "accountant"], write: ["admin", "accountant"] },
  sales_invoices: {
    read: ["admin", "sales", "accountant", "procurement"],
    write: ["admin", "sales", "accountant"],
  },
  // پیش‌نویس پیش‌فاکتور متره و پیش‌فاکتورهای ارسال‌شده: هر کاربر فقط ردیف‌های خودش را می‌بیند.
  proforma_drafts: { read: ALL_STAFF, write: ALL_STAFF },
  sent_proformas: { read: ALL_STAFF, write: ALL_STAFF },
  // مشخصات ثبت‌شدهٔ صفحهٔ محاسبات: هر کاربر فقط ردیف خودش را دارد.
  calculator_specs: { read: ALL_STAFF, write: ALL_STAFF },
  site_daily_logs: {
    read: ["admin", "sales", "engineering", "factory"],
    write: ["admin", "engineering", "factory"],
  },
  shipping_manifests: {
    read: ["admin", "engineering", "factory", "procurement"],
    write: ["admin", "factory", "procurement"],
  },
  suppliers: { read: ["admin", "procurement", "engineering", "sales"], write: ["admin", "procurement"] },
  supplier_quotes: {
    read: ["admin", "procurement", "engineering", "sales"],
    write: ["admin", "procurement", "engineering", "sales"],
  },
  workdesk_permissions: { read: ALL_STAFF, write: ["admin"] },
  // یادداشت‌ها و تنظیمات شخصی: هر کاربر فقط ردیف‌های خودش را می‌بیند (فیلتر در buildWhere).
  personal_notes: { read: ALL_STAFF, write: ALL_STAFF },
  user_preferences: { read: ALL_STAFF, write: ALL_STAFF },
  user_substitutes: { read: ALL_STAFF, write: ["admin"] },
  org_units: { read: ALL_STAFF, write: ["admin"] },
  ai_review_gateway_state: { read: [], write: [] },
  attendance_records: { read: ALL_STAFF, write: ALL_STAFF },
  attendance_logs: { read: ALL_STAFF, write: ALL_STAFF },
  employee_attendance_settings: { read: ALL_STAFF, write: ["admin", "accountant"] },
  leave_requests: { read: ALL_STAFF, write: ALL_STAFF },
  leave_policies: { read: ALL_STAFF, write: ["admin"] },
};

// جدول‌هایی که دسترسی نقش‌محورشان با واگذاری صریح همان ماژول از سوی مدیر قابل
// باز شدن است؛ فقط دسترسی‌های ذخیره‌شده با allowed === true اثر می‌كنند.
const TABLE_MODULES: Record<string, string> = {
  activity_logs: "activity",
  shared_prices: "pricing",
  project_contracts: "ledger",
  payment_milestones: "ledger",
  project_transactions: "ledger",
  company_expenses: "ledger",
  sales_invoices: "ledger",
  invoice_number_counters: "ledger",
  site_daily_logs: "site-logs",
  shipping_manifests: "logistics",
  suppliers: "suppliers",
  supplier_quotes: "suppliers",
  user_roles: "users",
  user_module_permissions: "users",
  password_reset_requests: "users",
  org_units: "users",
  user_substitutes: "users",
  workdesk_permissions: "users",
  attendance_records: "attendance",
  attendance_logs: "attendance",
  employee_attendance_settings: "attendance",
  leave_requests: "attendance",
  leave_policies: "attendance",
};

const COLUMN = /^[A-Za-z0-9_]{1,64}$/;

function assertColumn(value: string): string {
  if (!COLUMN.test(value)) throw new Error(`ستون نامعتبر است: ${value}`);
  return value;
}

function bindValue(value: unknown): unknown {
  if (value === true) return 1;
  if (value === false) return 0;
  if (value === undefined) return null;
  return value;
}

function jsonColumn(column: string): string {
  return `json_extract(data, '$.${assertColumn(column)}')`;
}

function buildWhere(table: string, filters: Filter[], userId: string, role: string) {
  const clauses: string[] = ["table_name = ?"];
  const params: unknown[] = [table];
  for (const filter of filters ?? []) {
    const column = assertColumn(filter.col);
    const values = Array.isArray(filter.value) ? filter.value : [];
    let clause: string;
    if (filter.op === "in") {
      clause =
        values.length === 0
          ? "0 = 1"
          : `${jsonColumn(column)} IN (${values.map(() => "?").join(", ")})`;
      if (values.length > 0) params.push(...values.map(bindValue));
    } else if (filter.op === "is") {
      clause =
        filter.value === null
          ? `${jsonColumn(column)} IS NULL`
          : `${jsonColumn(column)} IS ?`;
      if (filter.value !== null) params.push(bindValue(filter.value));
    } else {
      const operator =
        filter.op === "eq"
          ? "="
          : filter.op === "neq"
            ? "<>"
            : filter.op === "gt"
              ? ">"
              : filter.op === "gte"
                ? ">="
                : filter.op === "lt"
                  ? "<"
                  : filter.op === "lte"
                    ? "<="
                    : "LIKE";
      clause = `${jsonColumn(column)} ${operator} ?`;
      params.push(bindValue(filter.value));
    }
    clauses.push(filter.not ? `NOT (${clause})` : clause);
  }
  if (table === "staff_chat_messages" && role !== "admin") {
    clauses.push("(json_extract(data, '$.conversation_key') = 'general' OR json_extract(data, '$.conversation_key') LIKE ?)");
    params.push(`%${userId}%`);
  }
  if (
    table === "personal_notes" ||
    table === "user_preferences" ||
    table === "proforma_drafts" ||
    table === "sent_proformas" ||
    table === "calculator_specs"
  ) {
    // مالکیت ردیف‌های شخصی از سمت سرور تعیین می‌شود؛ حتی برای مدیر ارشد هم ردیف دیگری دیده نمی‌شود.
    clauses.push(`${jsonColumn("user_id")} = ?`);
    params.push(userId);
  }
  if (table === "attendance_records" || table === "attendance_logs" || table === "leave_requests" || table === "leave_policies") {
    if (role !== "admin" && role !== "accountant") {
      clauses.push(`${jsonColumn("user_id")} = ?`);
      params.push(userId);
    }
  }
  if (table === "profiles" && role !== "admin") {
    // Every active colleague is visible to staff (the portal directory needs it);
    // network accounts without a profile row are handled by the join below.
    clauses.push("1 = 1");
  }
  return { sql: clauses.join(" AND "), params };
}

function parseRow(raw: { id: string; data: string }, table: string): Record<string, unknown> {
  const parsed = JSON.parse(raw.data) as Record<string, unknown>;
  parsed["id"] = raw["id"];
  if (table === "user_roles" || table === "profiles") parsed["user_id"] = raw["id"];
  return parsed;
}

function checkAccess(
  table: string,
  action: QueryRequest["action"],
  role: string,
  grants: Record<string, boolean>,
): string | null {
  if (!TABLES.has(table)) return "این جدول در دسترس نیست.";
  const policy = POLICIES[table];
  if (!policy) return null;
  const allowed = action === "select" ? policy.read : policy.write;
  if (allowed === null) return null;
  if (allowed.length === 0) return "این جدول فقط از سمت سرور در دسترس است.";
  if (allowed.includes(role)) return null;
  const grantedModule = TABLE_MODULES[table];
  if (grantedModule && grants[grantedModule] === true) return null;
  return "دسترسی شما به این بخش کافی نیست.";
}

export async function loadModuleGrants(
  db: D1Like,
  userId: string,
): Promise<Record<string, boolean>> {
  const rows = await db
    .prepare(
      "SELECT data FROM records WHERE table_name = 'user_module_permissions' AND json_extract(data, '$.user_id') = ?",
    )
    .bind(userId)
    .all<{ data: string }>();
  const grants: Record<string, boolean> = {};
  for (const row of rows.results ?? []) {
    try {
      const data = JSON.parse(row.data) as Record<string, unknown>;
      const module = data["module"];
      if (typeof module === "string" && data["allowed"] === true) grants[module] = true;
    } catch {
      // ردیف دسترسی خراب نباید کل درخواست را از کار بیندازد.
    }
  }
  return grants;
}

async function selectRecords(
  db: D1Like,
  request: QueryRequest,
  userId: string,
  role: string,
): Promise<QueryResult> {
  const table = request.table;
  const { sql, params } = buildWhere(table, request.filters ?? [], userId, role);
  if (request.count) {
    const total = await db
      .prepare(`SELECT COUNT(*) AS total FROM records WHERE ${sql}`)
      .bind(...params)
      .first<{ total: number }>();
    return { data: request.head ? null : [], error: null, count: Number(total?.total ?? 0) };
  }
  const order = (request.order ?? []).map((item) => {
    const direction = item.ascending ? "ASC NULLS LAST" : "DESC NULLS FIRST";
    return `${jsonColumn(item.col)} ${direction}`;
  });
  const limit = Math.min(Math.max(request.limit ?? 5000, 1), 5000);
  const statement = `SELECT id, data FROM records WHERE ${sql}${
    order.length ? ` ORDER BY ${order.join(", ")}` : ""
  } LIMIT ${limit}`;
  const result = await db
    .prepare(statement)
    .bind(...params)
    .all<{ id: string; data: string }>();
  const rows = (result.results ?? []).map((row) => parseRow(row, table));
  return { data: rows, error: null, count: rows.length };
}

async function insertRecords(
  db: D1Like,
  request: QueryRequest,
  userId: string,
): Promise<QueryResult> {
  const rows = (request.rows ?? []).map((row) => ({ ...row }));
  const statements: D1Statement[] = [];
  const ids: string[] = [];
  const timestamp = nowIso();
  for (const row of rows) {
    const id = typeof row["id"] === "string" && row["id"] ? row["id"] : crypto.randomUUID();
    row["id"] = id;
    ids.push(id);
    const data: Record<string, unknown> = { ...row, id, created_at: row["created_at"] ?? timestamp, updated_at: timestamp };
    if (request.table === "staff_chat_messages") {
      data["sender_id"] = userId;
      data["is_edited"] = false;
      data["is_deleted"] = false;
      if (row["sender_name"] === undefined) data["sender_name"] = "";
    }
    statements.push(
      db
        .prepare("INSERT INTO records (table_name, id, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?)")
        .bind(request.table, id, JSON.stringify(data), String(data["created_at"]), timestamp),
    );
  }
  if (statements.length === 0) return { data: [], error: null };
  await db.batch(statements);
  if (request.action === "insert" && !request.columns) return { data: null, error: null };
  if (ids.length === 0) return { data: null, error: null };
  const found = await db
    .prepare(
      `SELECT id, data FROM records WHERE table_name = ? AND id IN (${ids.map(() => "?").join(", ")})`,
    )
    .bind(request.table, ...ids)
    .all<{ id: string; data: string }>();
  return { data: (found.results ?? []).map((row) => parseRow(row, request.table)), error: null };
}

async function updateRecords(
  db: D1Like,
  request: QueryRequest,
  userId: string,
  role: string,
): Promise<QueryResult> {
  const table = request.table;
  const { sql, params } = buildWhere(table, request.filters ?? [], userId, role);
  if (table === "staff_chat_messages") {
    const patch = request.patch ?? {};
    const guard = await db
      .prepare(`SELECT id, data FROM records WHERE ${sql}`)
      .bind(...params)
      .all<{ id: string; data: string }>();
    for (const row of guard.results ?? []) {
      const data = JSON.parse(row.data) as Record<string, unknown>;
      if (data["sender_id"] !== userId && role !== "admin") {
        return { data: null, error: { message: "فقط فرستنده یا مدیر می‌تواند پیام را تغییر دهد." } };
      }
      if (data["is_deleted"] === true) {
        return { data: null, error: { message: "پیام حذف‌شده قابل تغییر نیست." } };
      }
      if (Object.keys(patch).some((key) => !["text", "is_edited", "is_deleted"].includes(key))) {
        return { data: null, error: { message: "تنها متن پیام قابل ویرایش است." } };
      }
    }
  }
  const patch = { ...(request.patch ?? {}) };
  if (table === "staff_chat_messages") {
    patch["updated_at"] = nowIso();
    if (typeof patch["text"] === "string") patch["is_edited"] = true;
  }
  await db
    .prepare(`UPDATE records SET data = json_patch(data, ?), updated_at = ? WHERE ${sql}`)
    .bind(JSON.stringify(patch), nowIso(), ...params)
    .run();
  if (!request.columns) return { data: null, error: null };
  return selectRecords(db, { ...request, action: "select" }, userId, role);
}

async function deleteRecords(
  db: D1Like,
  request: QueryRequest,
  userId: string,
  role: string,
): Promise<QueryResult> {
  const { sql, params } = buildWhere(request.table, request.filters ?? [], userId, role);
  await db.prepare(`DELETE FROM records WHERE ${sql}`).bind(...params).run();
  return { data: null, error: null };
}

async function upsertRecords(
  db: D1Like,
  request: QueryRequest,
  userId: string,
): Promise<QueryResult> {
  const conflictColumns = (request.onConflict ?? "id")
    .split(",")
    .map((column) => column.trim())
    .filter(Boolean);
  const timestamp = nowIso();
  const written: string[] = [];
  for (const row of request.rows ?? []) {
    const existing = await selectRecords(
      db,
      {
        table: request.table,
        action: "select",
        filters: conflictColumns.map((column) => ({
          col: column,
          op: "eq" as const,
          value: row[column],
        })),
        limit: 1,
      },
      userId,
      "admin",
    );
    const match = Array.isArray(existing.data) ? (existing.data[0] as Record<string, unknown> | undefined) : undefined;
    if (match) {
      const id = String(match["id"]);
      await db
        .prepare("UPDATE records SET data = json_patch(data, ?), updated_at = ? WHERE table_name = ? AND id = ?")
        .bind(JSON.stringify(row), timestamp, request.table, id)
        .run();
      written.push(id);
    } else {
      const id = typeof row["id"] === "string" && row["id"] ? row["id"] : crypto.randomUUID();
      const data = { ...row, id, created_at: row["created_at"] ?? timestamp, updated_at: timestamp };
      await db
        .prepare("INSERT INTO records (table_name, id, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?)")
        .bind(request.table, id, JSON.stringify(data), timestamp, timestamp)
        .run();
      written.push(id);
    }
  }
  if (!request.columns || written.length === 0) return { data: null, error: null };
  const found = await db
    .prepare(
      `SELECT id, data FROM records WHERE table_name = ? AND id IN (${written.map(() => "?").join(", ")})`,
    )
    .bind(request.table, ...written)
    .all<{ id: string; data: string }>();
  return { data: (found.results ?? []).map((row) => parseRow(row, request.table)), error: null };
}

export async function runQuery(
  request: QueryRequest,
  user: StoreUser,
  db: D1Like,
  grants: Record<string, boolean> = {},
): Promise<QueryResult> {
  if (!TABLES.has(request.table)) return { data: null, error: { message: "جدول نامعتبر است." } };
  const role = user.role ?? "viewer";
  const denied = checkAccess(request.table, request.action, role, grants);
  if (denied) return { data: null, error: { message: denied, code: "42501" } };

  // دفتر کل مالی: ویرایش و حذف کامل سند برای مدیر و حسابدار مجاز است، اما فروش
  // و سایر نقش‌ها فقط می‌توانند سند رسمی جدید ثبت کنند.
  // ابطال فقط مدیر است و حتماً باید دلیل داشته باشد.
  if (request.table === "project_transactions") {
    const elevated = role === "admin" || role === "accountant" || grants["ledger"] === true;
    if (request.action === "update" || request.action === "delete") {
      if (!elevated) {
        return { data: null, error: { message: "ویرایش و حذف سند فقط برای مدیر و حسابدار مجاز است.", code: "42501" } };
      }
    }
    if (request.action === "delete" && !elevated) {
      return { data: null, error: { message: "حذف کامل سند فقط برای مدیر و حسابدار مجاز است.", code: "42501" } };
    }
    if (request.action === "update") {
      const patch = request.patch ?? {};
      const voiding = Boolean(patch["voided_at"]);
      if (voiding) {
        if (role !== "admin") {
          return { data: null, error: { message: "ابطال سند فقط برای مدیر مجاز است.", code: "42501" } };
        }
        if (typeof patch["void_reason"] !== "string" || !String(patch["void_reason"]).trim()) {
          return { data: null, error: { message: "برای ابطال سند دلیل لازم است.", code: "22023" } };
        }
        if (Object.keys(patch).some((k) => !["voided_at", "void_reason"].includes(k))) {
          return { data: null, error: { message: "ابطال باید جدا از ویرایش انجام شود؛ اول سند را ویرایش کنید، بعد آن را ابطال کنید.", code: "22023" } };
        }
      }
    }
  }

  if (
    request.table === "personal_notes" ||
    request.table === "user_preferences" ||
    request.table === "proforma_drafts" ||
    request.table === "sent_proformas" ||
    request.table === "calculator_specs"
  ) {
    // هویت کاربر هرگز از بدنهٔ درخواست خوانده نمی‌شود؛ مالک ردیف همان کاربر نشست است.
    if (Array.isArray(request.rows)) {
      const owner =
        request.table === "user_preferences" || request.table === "calculator_specs"
          ? { id: user.id, user_id: user.id }
          : { user_id: user.id };
      request.rows = request.rows.map((row) => ({ ...row, ...owner }));
    }
  }

  if (request.action === "select") return selectRecords(db, request, user.id, role);
  if (request.action === "insert") return insertRecords(db, request, user.id);
  if (request.action === "update") return updateRecords(db, request, user.id, role);
  if (request.action === "delete") return deleteRecords(db, request, user.id, role);
  if (request.action === "upsert") return upsertRecords(db, request, user.id);
  return { data: null, error: { message: "عملیات نامعتبر است." } };
}

/* ------------------------------------------------------------ letter numbers */

export async function allocateLetterNumber(kind: string, year: number, db: D1Like): Promise<string> {
  const key = `letters:${kind}:${year}`;
  const row = await db
    .prepare(
      "INSERT INTO counters (name, value) VALUES (?, 1) ON CONFLICT(name) DO UPDATE SET value = counters.value + 1 RETURNING value",
    )
    .bind(key)
    .first<{ value: number }>();
  const sequence = Number(row?.value ?? 1);
  return `${year}-${String(sequence).padStart(4, "0")}`;
}

function persianYear(date = new Date()): number {
  const year = Number(
    new Intl.DateTimeFormat("en-US-u-ca-persian", { year: "numeric", timeZone: "Asia/Tehran" })
      .formatToParts(date)
      .find((part) => part.type === "year")?.value,
  );
  if (!Number.isInteger(year)) throw new Error("سال شمسی تعیین نشد.");
  return year;
}

/** شمارهٔ خودکار پیش‌فاکتور؛ شمارنده در D1 است و بین همهٔ حساب‌ها یکتاست. */
export async function allocateProformaNumber(db: D1Like): Promise<string> {
  const year = persianYear();
  const key = `proformas:${year}`;
  const row = await db
    .prepare(
      "INSERT INTO counters (name, value) VALUES (?, 1) ON CONFLICT(name) DO UPDATE SET value = counters.value + 1 RETURNING value",
    )
    .bind(key)
    .first<{ value: number }>();
  const sequence = Number(row?.value ?? 1);
  return `KKYT-${year}-${String(sequence).padStart(4, "0")}`;
}

export async function effectiveAssignee(db: D1Like, userId: string): Promise<string> {
  const today = new Date().toISOString().slice(0, 10);
  const rows = await db
    .prepare(
      "SELECT id, data FROM records WHERE table_name = 'user_substitutes' AND json_extract(data, '$.user_id') = ?",
    )
    .bind(userId)
    .all<{ id: string; data: string }>();
  for (const row of rows.results ?? []) {
    const data = JSON.parse(row.data) as Record<string, unknown>;
    const start = typeof data["start_date"] === "string" ? data["start_date"].slice(0, 10) : "";
    const end = typeof data["end_date"] === "string" ? data["end_date"].slice(0, 10) : "";
    if (start && end && start <= today && today <= end && typeof data["substitute_id"] === "string") {
      return data["substitute_id"];
    }
  }
  return userId;
}
