/**
 * Browser client for the site's own storage (D1 records + R2 files).
 *
 * It exposes the small part of the Supabase-style API that the portal uses, so the
 * portal components keep working unchanged while every request now goes to this
 * site's own `/api` endpoints instead of an external backend.
 */

import {
  clearDemoSession,
  DEMO_ACCESS_TOKEN,
  DEMO_USER_EMAIL,
  DEMO_USER_ID,
  hasDemoSession,
  isDemoModeEnabled,
} from "@/lib/demo-mode";

type Filter = {
  col: string;
  op: "eq" | "neq" | "in" | "gt" | "gte" | "lt" | "lte" | "like" | "is";
  value: unknown;
  not?: boolean;
};

type QueryBody = {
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

export type StoreError = { message: string; code?: string };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type StoreResult<T = any> = { data: T; error: StoreError | null; count?: number | null };

const EMBEDS: Record<string, { table: string; foreignKey: string }> = {
  supplier_quotes: { table: "suppliers", foreignKey: "supplier_id" },
};

const demoSession: Session = {
  access_token: DEMO_ACCESS_TOKEN,
  refresh_token: DEMO_ACCESS_TOKEN,
  token_type: "bearer",
  expires_at: Math.floor(Date.now() / 1000) + 60 * 60 * 12,
  user: {
    id: DEMO_USER_ID,
    email: DEMO_USER_EMAIL,
    user_metadata: {},
    created_at: new Date().toISOString(),
  },
};

function demoEmptyData(single?: "one" | "maybe" | null): unknown {
  return single ? null : [];
}

const demoReadOnlyError = { message: "در پیش‌نمایش دمو ثبت و تغییر اطلاعات غیرفعال است." };

async function post<T>(body: unknown): Promise<T> {
  if (isDemoModeEnabled) {
    const request = body as { batch?: QueryBody[]; action?: QueryBody["action"]; single?: "one" | "maybe" | null };
    if (Array.isArray(request?.batch)) {
      return {
        results: request.batch.map((item) => ({
          data: demoEmptyData(item?.single),
          error: item?.action === "select" ? null : demoReadOnlyError,
          count: 0,
        })),
      } as T;
    }
    return {
      data: demoEmptyData(request?.single),
      error: request?.action === "select" ? null : demoReadOnlyError,
      count: 0,
    } as T;
  }
  const response = await fetch("/api/db", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify(body),
  });
  const payload = (await response.json().catch(() => null)) as T | null;
  if (!response.ok || payload === null) {
    const message =
      payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
        ? payload.error
        : `درخواست داده انجام نشد (${response.status}).`;
    throw new Error(message);
  }
  return payload;
}

class QueryBuilder implements PromiseLike<StoreResult<any>> {
  private body: QueryBody;

  constructor(table: string) {
    this.body = { table, action: "select", filters: [], order: [] };
  }

  select(columns = "*", options?: { count?: "exact" | "planned" | "estimated"; head?: boolean }) {
    if (this.body.action === "select") this.body.columns = columns;
    else this.body.columns = columns;
    if (options?.count) this.body.count = true;
    if (options?.head) this.body.head = true;
    if (this.body.action !== "select") this.body.action = this.body.action;
    return this;
  }

  // Rows come from hand-written portal forms, so they are accepted as-is.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  insert(rows: any) {
    this.body.action = "insert";
    this.body.rows = (Array.isArray(rows) ? rows : [rows]) as Record<string, any>[];
    return this;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  upsert(rows: any, options?: { onConflict?: string }) {
    this.body.action = "upsert";
    this.body.rows = (Array.isArray(rows) ? rows : [rows]) as Record<string, any>[];
    if (options?.onConflict) this.body.onConflict = options.onConflict;
    return this;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  update(patch: any) {
    this.body.action = "update";
    this.body.patch = patch as Record<string, any>;
    return this;
  }

  delete() {
    this.body.action = "delete";
    return this;
  }

  eq(column: string, value: unknown) {
    return this.filter(column, "eq", value);
  }

  neq(column: string, value: unknown) {
    return this.filter(column, "neq", value);
  }

  in(column: string, values: unknown[]) {
    return this.filter(column, "in", values);
  }

  gt(column: string, value: unknown) {
    return this.filter(column, "gt", value);
  }

  gte(column: string, value: unknown) {
    return this.filter(column, "gte", value);
  }

  lt(column: string, value: unknown) {
    return this.filter(column, "lt", value);
  }

  lte(column: string, value: unknown) {
    return this.filter(column, "lte", value);
  }

  like(column: string, value: unknown) {
    return this.filter(column, "like", value);
  }

  is(column: string, value: null) {
    return this.filter(column, "is", value);
  }

  /** Negates the next filter, matching `.not(column, operator, value)` behaviour. */
  not(column: string, operator: "eq" | "neq" | "in" | "is" | "gt" | "lt", value: unknown) {
    this.body.filters = [
      ...(this.body.filters ?? []),
      { col: column, op: operator, value, not: true },
    ];
    return this;
  }

  order(column: string, options?: { ascending?: boolean }) {
    this.body.order = [...(this.body.order ?? []), { col: column, ascending: options?.ascending !== false }];
    return this;
  }

  limit(value: number) {
    this.body.limit = value;
    return this;
  }

  single() {
    this.body.single = "one";
    return this;
  }

  maybeSingle() {
    this.body.single = "maybe";
    return this;
  }

  /** The request this builder would send, used to combine several reads into one call. */
  snapshot(): QueryBody {
    return { ...this.body, filters: [...(this.body.filters ?? [])], order: [...(this.body.order ?? [])] };
  }

  private filter(column: string, op: Filter["op"], value: unknown) {
    this.body.filters = [...(this.body.filters ?? []), { col: column, op, value }];
    return this;
  }

  private async run(): Promise<StoreResult<any>> {
    const embedMatch =
      this.body.action === "select"
        ? /^(\*)?\s*,?\s*([a-z_]+)\(([^)]*)\)$/i.exec(this.body.columns ?? "")
        : null;
    const request: QueryBody = { ...this.body };
    if (embedMatch) request.columns = embedMatch[1] ? "*" : "";

    let payload: { data: unknown; error: StoreError | null; count?: number | null };
    try {
      payload = await post<{ data: unknown; error: StoreError | null; count?: number | null }>(request);
    } catch (cause) {
      return { data: null, error: { message: cause instanceof Error ? cause.message : "خطای نامشخص" } };
    }

    // The portal components were written against loosely typed rows.
    let data = payload.data as Record<string, any>[] | Record<string, any> | null;
    if (embedMatch) {
      const relation = EMBEDS[this.body.table];
      const rows = Array.isArray(data) ? data : data ? [data] : [];
      if (relation && rows.length > 0) {
        const ids = Array.from(
          new Set(rows.map((row) => row[relation.foreignKey]).filter((value): value is string => typeof value === "string")),
        );
        const columns = (embedMatch[3] ?? "*")
          .split(",")
          .map((column) => column.trim())
          .filter((column) => /^[A-Za-z0-9_]+$/.test(column));
        if (ids.length > 0) {
          const related = await post<{ data: Record<string, unknown>[] }>({
            table: relation.table,
            action: "select",
            columns: "*",
            filters: [{ col: "id", op: "in", value: ids }],
            limit: ids.length,
          });
          const byId = new Map((related.data ?? []).map((row) => [String(row["id"]), row]));
          for (const row of rows) {
            const match = byId.get(String(row[relation.foreignKey]));
            if (!match) {
              row["suppliers"] = null;
              continue;
            }
            row["suppliers"] =
              columns.length && columns[0] !== "*"
                ? Object.fromEntries(columns.map((column) => [column, match[column] ?? null]))
                : match;
          }
        }
      }
      data = this.body.single ? (rows[0] ?? null) : rows;
    }

    if (this.body.single === "one" && !Array.isArray(data) && data === null) {
      return {
        data: null,
        error: { message: "نتیجه‌ای برای این درخواست پیدا نشد.", code: "PGRST116" },
        count: payload.count ?? null,
      };
    }
    if (this.body.single === "maybe" && Array.isArray(data)) {
      data = data[0] ?? null;
    }

    return { data, error: payload.error ?? null, count: payload.count ?? null };
  }

  then<TResult1 = StoreResult<any>, TResult2 = never>(
    onfulfilled?: ((value: StoreResult<any>) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): Promise<TResult1 | TResult2> {
    return this.run().then(onfulfilled, onrejected);
  }
}

/**
 * Runs several plain reads in one HTTP request. The worker still applies the session,
 * origin and per-table policies to every query, so this only removes transport overhead.
 */
export async function selectBatch<T extends readonly unknown[]>(
  queries: T,
): Promise<{ [K in keyof T]: StoreResult }> {
  const snapshots = (queries as readonly QueryBuilder[]).map((query) => query.snapshot());
  try {
    const payload = await post<{ results?: StoreResult[] }>({ batch: snapshots });
    const results = (payload.results ?? []) as StoreResult[];
    return snapshots.map((request, index) => {
      const result = results[index] ?? { data: null, error: { message: "پاسخ ناقص از سرور." } };
      let data = result.data as unknown;
      if (request.single === "maybe" && Array.isArray(data)) data = data[0] ?? null;
      if (request.single === "one") {
        if (Array.isArray(data)) data = data[0] ?? null;
        if (data === null) {
          return {
            data: null,
            error: result.error ?? { message: "نتیجه‌ای برای این درخواست پیدا نشد.", code: "PGRST116" },
            count: result.count ?? null,
          };
        }
      }
      return { ...result, data };
    }) as unknown as { [K in keyof T]: StoreResult };
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "درخواست داده انجام نشد.";
    return snapshots.map(() => ({
      data: null,
      error: { message },
    })) as unknown as { [K in keyof T]: StoreResult };
  }
}

/* --------------------------------------------------------------- auth state */

type SessionUser = {
  id: string;
  email: string;
  user_metadata: Record<string, string>;
  created_at?: string;
};

type Session = {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_at: number;
  user: SessionUser;
};

type AuthListener = (event: string, session: Session | null) => void;

let cachedSession: Session | null = null;
let sessionLoaded = false;
let sessionRequest: Promise<Session | null> | null = null;
const listeners = new Set<AuthListener>();

function notify(event: string) {
  for (const listener of listeners) listener(event, cachedSession);
}

async function fetchSession(): Promise<Session | null> {
  if (isDemoModeEnabled) return hasDemoSession() ? demoSession : null;
  try {
    const response = await fetch("/api/session", { credentials: "same-origin" });
    if (!response.ok) return null;
    const payload = (await response.json()) as { session?: Session | null };
    return payload.session ?? null;
  } catch {
    return null;
  }
}

async function getSession(): Promise<Session | null> {
  if (sessionLoaded) return cachedSession;
  if (!sessionRequest) {
    sessionRequest = fetchSession().then((session) => {
      cachedSession = session;
      sessionLoaded = true;
      sessionRequest = null;
      return session;
    });
  }
  return sessionRequest;
}

export function invalidateSession() {
  sessionLoaded = false;
  sessionRequest = null;
}

const auth = {
  async getSession() {
    const session = await getSession();
    return { data: { session }, error: null };
  },
  async getUser() {
    const session = await getSession();
    return session
      ? { data: { user: session.user }, error: null }
      : { data: { user: null }, error: { message: "برای این کار باید وارد شوید." } };
  },
  onAuthStateChange(callback: AuthListener) {
    listeners.add(callback);
    void getSession();
    return {
      data: {
        subscription: {
          unsubscribe() {
            listeners.delete(callback);
          },
        },
      },
    };
  },
  async signOut() {
    if (isDemoModeEnabled) {
      clearDemoSession();
      cachedSession = null;
      sessionLoaded = true;
      notify("SIGNED_OUT");
      return { error: null };
    }
    try {
      await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ action: "logout" }),
      });
    } catch (cause) {
      return { error: { message: cause instanceof Error ? cause.message : "خروج انجام نشد." } };
    }
    cachedSession = null;
    sessionLoaded = true;
    notify("SIGNED_OUT");
    return { error: null };
  },
  async setSession() {
    invalidateSession();
    const session = await getSession();
    notify("SIGNED_IN");
    return { data: { session }, error: null };
  },
  async refreshSession(): Promise<{ data: { session: Session | null }; error: StoreError | null }> {
    invalidateSession();
    const session = await getSession();
    return { data: { session }, error: null };
  },
};

/* ------------------------------------------------------------------ storage */

type SignedUrlOptions = { download?: string | boolean };

function fileUrl(bucket: string, path: string, download?: string | boolean) {
  const params = new URLSearchParams({ bucket, path });
  if (download) params.set("download", download === true ? "1" : download);
  return `/api/files?${params.toString()}`;
}

const storage = {
  from(bucket: string) {
    return {
      async upload(
        path: string,
        file: File | Blob,
        options?: { upsert?: boolean; contentType?: string; cacheControl?: string },
      ) {
        if (isDemoModeEnabled) return { data: null, error: demoReadOnlyError };
        const form = new FormData();
        form.append("bucket", bucket);
        form.append("path", path);
        form.append("upsert", options?.upsert ? "1" : "0");
        const named =
          file instanceof File
            ? file
            : new File([file], path.split("/").pop() || "file", { type: file.type });
        form.append("file", named);
        try {
          const response = await fetch("/api/files", {
            method: "POST",
            credentials: "same-origin",
            body: form,
          });
          if (!response.ok) {
            const message = await response.text().catch(() => "");
            return { data: null, error: { message: message || "بارگذاری فایل انجام نشد." } };
          }
          return { data: { path }, error: null };
        } catch (cause) {
          return {
            data: null,
            error: { message: cause instanceof Error ? cause.message : "بارگذاری فایل انجام نشد." },
          };
        }
      },
      async createSignedUrl(path: string, _expiresIn: number, options?: SignedUrlOptions) {
        return { data: { signedUrl: fileUrl(bucket, path, options?.download) }, error: null };
      },
      async remove(paths: string[]) {
        if (isDemoModeEnabled) return { data: null, error: demoReadOnlyError };
        try {
          const response = await fetch("/api/files", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify({ action: "remove", bucket, paths }),
          });
          if (!response.ok) return { data: null, error: { message: "حذف فایل انجام نشد." } };
          return { data: null, error: null };
        } catch (cause) {
          return {
            data: null,
            error: { message: cause instanceof Error ? cause.message : "حذف فایل انجام نشد." },
          };
        }
      },
      async download(path: string) {
        try {
          const response = await fetch(fileUrl(bucket, path), { credentials: "same-origin" });
          if (!response.ok) return { data: null, error: { message: "خواندن فایل انجام نشد." } };
          return { data: await response.blob(), error: null };
        } catch (cause) {
          return {
            data: null,
            error: { message: cause instanceof Error ? cause.message : "خواندن فایل انجام نشد." },
          };
        }
      },
    };
  },
};

/* ----------------------------------------------------------------- realtime */

type ChangeHandler = {
  type: string;
  filter: { event?: string; table?: string; filter?: string } | undefined;
  callback: (payload: { eventType: string; new: Record<string, unknown> }) => void;
};

type ChannelOptions = { config?: { presence?: { key?: string } } };

// One presence ping every two minutes keeps the online list fresh while cutting
// the site's automatic request volume in half.
const PRESENCE_INTERVAL_MS = 120_000;

class Channel {
  name: string;
  private handlers: ChangeHandler[] = [];
  private timers: ReturnType<typeof setInterval>[] = [];
  private presenceTimer: ReturnType<typeof setTimeout> | null = null;
  private hiddenSince: number | null = null;
  private online: Record<string, unknown[]> = {};
  private presenceHandlers: (() => void)[] = [];
  private statusCallback: ((status: string) => void) | null = null;
  private subscribed = false;

  constructor(name: string, private options?: ChannelOptions) {
    this.name = name;
  }

  on(
    type: string,
    filter: { event?: string; table?: string; schema?: string; filter?: string } | { event?: string },
    callback: (payload: { eventType: string; new: Record<string, unknown> }) => void,
  ) {
    this.handlers.push({ type, filter: filter as ChangeHandler["filter"], callback });
    if (type === "presence") this.presenceHandlers.push(() => callback({ eventType: "SYNC", new: {} }));
    return this;
  }

  presenceState() {
    return this.online;
  }

  async track(..._args: unknown[]) {
    return "ok";
  }

  async unsubscribe() {
    for (const timer of this.timers) clearInterval(timer);
    this.timers = [];
    if (this.presenceTimer) {
      clearTimeout(this.presenceTimer);
      this.presenceTimer = null;
    }
    this.hiddenSince = null;
    this.subscribed = false;
    void fetch("/api/chat/presence", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ action: "leave" }),
    }).catch(() => undefined);
    return "ok";
  }

  subscribe(callback?: (status: string) => void) {
    this.statusCallback = callback ?? null;
    const presence = this.options?.config?.presence;

    const ping = async () => {
      // Do not spend the site's request budget while the tab is in the background.
      if (typeof document !== "undefined" && document.hidden) return;
      try {
        const response = await fetch("/api/chat/presence", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ action: "ping", name: this.name }),
        });
        if (response.ok) {
          const payload = (await response.json()) as { online?: string[] };
          this.online = Object.fromEntries((payload.online ?? []).map((id) => [id, [{}]]));
          for (const handler of this.presenceHandlers) handler();
        }
      } catch {
        /* presence is best effort */
      }
    };

    if (presence) {
      void ping();
      // Presence is the only automatic traffic left, and it is strictly guarded:
      //   - only while the tab is visible
      //   - at most one request every 120 seconds
      //   - fully stopped after 10 minutes of the tab staying hidden
      const schedulePresence = () => {
        if (this.presenceTimer) return;
        const tick = async () => {
          if (typeof document !== "undefined" && document.hidden) {
            this.hiddenSince = this.hiddenSince ?? Date.now();
            if (Date.now() - this.hiddenSince > 10 * 60 * 1000) {
              this.presenceTimer = null;
              return; // stopped; reopen the chat to resume
            }
            this.presenceTimer = setTimeout(() => void tick(), PRESENCE_INTERVAL_MS);
            return;
          }
          this.hiddenSince = null;
          await ping();
          this.presenceTimer = setTimeout(() => void tick(), PRESENCE_INTERVAL_MS);
        };
        this.presenceTimer = setTimeout(() => void tick(), PRESENCE_INTERVAL_MS);
      };
      schedulePresence();
    }

    if (!this.subscribed) {
      this.subscribed = true;
      this.statusCallback?.("SUBSCRIBED");
    }

    // NOTE: automatic message polling has been intentionally removed.
    // Messages are loaded on open / send / manual refresh only.
    return this;
  }
}

const channels = new Map<string, Channel>();

function channel(name: string, options?: ChannelOptions) {
  const existing = channels.get(name);
  if (existing) return existing;
  const created = new Channel(name, options);
  channels.set(name, created);
  return created;
}

async function removeChannel(target: Channel) {
  channels.delete(target.name);
  await target.unsubscribe();
  return "ok";
}

export const supabase = {
  from(table: string) {
    return new QueryBuilder(table).select("*");
  },
  auth,
  storage,
  channel,
  removeChannel,
  async rpc(name: string, args: Record<string, unknown> = {}) {
    if (isDemoModeEnabled) return { data: null, error: demoReadOnlyError };
    try {
      const response = await fetch("/api/rpc", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ name, args }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { data?: unknown; error?: string }
        | null;
      if (!response.ok) return { data: null, error: { message: payload?.error ?? "درخواست انجام نشد." } };
      return { data: payload?.data ?? null, error: null };
    } catch (cause) {
      return {
        data: null,
        error: { message: cause instanceof Error ? cause.message : "درخواست انجام نشد." },
      };
    }
  },
};
