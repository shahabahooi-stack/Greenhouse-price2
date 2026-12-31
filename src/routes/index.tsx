import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/store/client";
import { GreenhouseDrawings } from "@/components/GreenhouseDrawings";
import { SitePlan } from "@/components/SitePlan";
import { Proforma } from "@/components/Proforma";
import { PurchaseList } from "@/components/PurchaseList";
import { SentProformas } from "@/components/SentProformas";
import {
  calculateQuote,
  emptyQuote,
  defaultSelection,
  defaultClimate,
  workbookPrices,
  extraPrices,
  type Selection,
  type QuoteId,
} from "@/lib/workbook-metrage";
import { QuoteControls } from "@/components/QuoteControls";
import { CalculationNumber } from "@/components/CalculationNumber";
import {
  metalLabels,
  metalWeightKey,
  pipeWeightKgPerMetre,
  type MetalType,
} from "@/lib/metal-material";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DimensionInput as Num } from "@/components/DimensionInput";
import {
  corridorAvailable,
  corridorDoubleWindow,
  corridorWidth,
  DEFAULT_CORRIDOR_WIDTH,
  DEFAULT_GUTTER_SLOPE,
  hasCorridor,
  totalLength,
} from "@/lib/greenhouse-layout";
import { area, type Inputs, type SpanWidth } from "@/lib/metrage";
import { toThousandToman } from "@/lib/price-presentation";
import { quoteProformaAmounts } from "@/lib/proforma";
import { equipmentRecommendations } from "@/lib/equipment-sizing";
import { MaterialPrices } from "@/components/MaterialPrices";
import { sheetDensityKey, defaultSheetDensity, sheetRateKey } from "@/lib/sheet-connectors";
import {
  Calculator,
  Ruler,
  MapPinned,
  Tags,
  FileText,
  Layers,
  ClipboardCheck,
  CircleCheck,
  ArrowUpLeft,
  ScanLine,
  PencilLine,
  Store,
} from "lucide-react";
import { dimensionErrors, type DimensionKey } from "@/lib/dimension-validation";
import { quotePriceFields } from "@/lib/quote-price-fields";
import {
  PRICE_TIMESTAMPS_KEY,
  priceTimestampsSchema,
  recordPriceUpdate,
  type PriceTimestamps,
} from "@/lib/price-freshness";
import { isPriceValue } from "@/lib/price-presentation";
import { useWebMCP } from "use-webmcp-tool";
import { runWebMCPTool } from "@/lib/webmcp-telemetry";
import {
  emptyProjectLocation,
  parseSavedProjectLocation,
  SITE_LOCATION_KEY,
  type ProjectLocation,
} from "@/lib/site-location";
import {
  SENT_PROFORMAS_KEY,
  addSentProforma,
  createSentProforma,
  parseSentProformas,
  sentProformasSchema,
  updateSentProforma,
  type SentProforma,
  type SentProformaDraft,
  type SentProformaUpdate,
} from "@/lib/sent-proformas";
import type { ProformaSpecs } from "@/lib/proforma-drafts";
import { calculatorSpecsFromRow, type CalculatorSpecsState } from "@/lib/calculator-specs";
import { usePortalAuth } from "@/components/portal/auth-context";
import { AccessDenied, PortalShell } from "@/components/portal/PortalShell";
import {
  DashboardModule,
  ProjectsModule,
  UsersModule,
} from "@/components/portal/PortalModules";
import { AccountModule } from "@/components/portal/AccountModule";
import { canAccessModuleForUser, type PortalModule } from "@/integrations/supabase/roles";
import { LogisticsModule } from "@/components/portal/LogisticsModule";
import { SiteDailyLogsModule } from "@/components/portal/SiteDailyLogsModule";
import { ProjectLedgerModule } from "@/components/portal/ProjectLedgerModule";
import { WorkDeskCenter } from "@/components/workdesk/WorkDeskCenter";
import { WelcomeGate } from "@/components/portal/WelcomeGate";
import { OfficialLettersModule } from "@/components/portal/OfficialLettersModule";
import { SuppliersModule } from "@/components/suppliers/SuppliersModule";
import { AttendanceModule } from "@/components/portal/AttendanceModule";
import { LOGISTICS_BOM_STORAGE_KEY, normalizeDateDigits } from "@/lib/erp-operations";

export const Route = createFileRoute("/")({
  ssr: false,
  validateSearch: (search: Record<string, unknown>) => {
    // نبودِ پارامتر module معنی دارد: یعنی کاربر آدرس پورتال را بدون بخش دلخواه باز کرده
    // و باید به صفحهٔ آغازین شخصی خودش برود.
    const requested = search["module"] === "finance" ? "ledger" : search["module"];
    const known = (
      [
        "account",
        "workdesk",
        "dashboard",
        "calculator",
        "projects",
        "activity",
        "pricing",
        "users",
        "logistics",
        "finance",
        "site-logs",
        "ledger",
        "suppliers",
        "letters",
        "attendance",
      ] as const
    ).find((value) => value === requested);
    return known ? { module: known } : {};
  },
  head: () => ({
    meta: [
      { title: "کیان کشت یاران توس | متره" },
      {
        name: "description",
        content: "سامانه متره، قیمت‌گذاری و پیش‌فاکتور گلخانه شرکت کیان کشت یاران توس.",
      },
      { property: "og:title", content: "کیان کشت یاران توس | متره" },
      {
        property: "og:description",
        content: "سامانه متره و پیش‌فاکتور گلخانه شرکت کیان کشت یاران توس",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const fa = (n: number, d = 0) =>
  new Intl.NumberFormat("fa-IR", { maximumFractionDigits: d }).format(n);
type Prices = Record<string, number> & { __profit: number; __labor: number };
const KEY = "metrage-prices-v1";
const initialInputs: Inputs = {
  spans: 3,
  width: 9,
  length: 30,
  columnHeight: 4,
  structure: "spanish",
  covering: true,
  coveringMaterial: "plastic-roof-polycarbonate-walls",
  plasticTube: true,
  skylight: false,
  skylightSpans: 1,
  skylightButterfly: true,
  reverseCorridor: false,
  corridorWidth: DEFAULT_CORRIDOR_WIDTH,
};

function Index() {
  const { module: requestedModule } = Route.useSearch();
  const module = (requestedModule ?? "workdesk") as PortalModule;
  const auth = usePortalAuth();
  const navigate = useNavigate();
  const landingApplied = useRef(false);

  // هر کاربر پس از ورود به صفحهٔ آغازین دلخواه خودش می‌رود (شخصی‌سازی حساب).
  useEffect(() => {
    if (!auth || landingApplied.current) return;
    landingApplied.current = true;
    if (requestedModule) return;
    let active = true;
    const cacheKey = `portal-start:${auth.userId}`;
    const cached = localStorage.getItem(cacheKey);
    const go = (target: string | null | undefined) => {
      if (!active || !target || target === module) return;
      if (!canAccessModuleForUser(auth.role, target as PortalModule, auth.permissions)) return;
      void navigate({ to: "/", search: { module: target as PortalModule }, replace: true });
    };
    if (cached) {
      go(cached);
      return () => {
        active = false;
      };
    }
    void (async () => {
      try {
        const { data } = await supabase
          .from("user_preferences")
          .select("default_module")
          .eq("user_id", auth.userId)
          .limit(1);
        const saved = Array.isArray(data)
          ? (data[0] as { default_module?: string } | undefined)
          : undefined;
        const target = saved?.default_module ?? null;
        if (target) localStorage.setItem(cacheKey, target);
        go(target);
      } catch (cause) {
        console.error("Unable to apply the personal start page.", cause);
      }
    })();
    return () => {
      active = false;
    };
  }, [auth, module, navigate, requestedModule]);

  // بدون سشن، صفحهٔ اول سامانه با دکمهٔ ورود نمایش داده می‌شود.
  if (!auth) return <WelcomeGate />;

  return (
    <PortalShell module={module} auth={auth}>
      {!canAccessModuleForUser(auth.role, module, auth.permissions) ? (
        <AccessDenied role={auth.role} />
      ) : module === "account" ? (
        <AccountModule
          auth={auth}
          onNavigate={(target) => void navigate({ to: "/", search: { module: target } })}
        />
      ) : module === "workdesk" ? (
        <WorkDeskCenter
          auth={auth}
          onNavigate={(target) => void navigate({ to: "/", search: { module: target } })}
        />
      ) : module === "calculator" ? (
        <CalculatorWorkspace />
      ) : module === "pricing" ? (
        <CalculatorWorkspace initialTab="prices" />
      ) : module === "dashboard" ? (
        <DashboardModule
          role={auth.role}
          onNavigate={(target) => void navigate({ to: "/", search: { module: target } })}
        />
      ) : module === "projects" ? (
        <ProjectsModule role={auth.role} />
      ) : module === "activity" ? (
        <UsersModule auth={auth} initialTab="audit" />
      ) : module === "logistics" ? (
        <LogisticsModule />
      ) : module === "site-logs" ? (
        <SiteDailyLogsModule role={auth.role} />
      ) : module === "letters" ? (
        <OfficialLettersModule auth={auth} />
      ) : module === "suppliers" ? (
        <SuppliersModule role={auth.role} />
      ) : module === "ledger" || module === "finance" ? (
        <ProjectLedgerModule role={auth.role} />
      ) : module === "attendance" ? (
        <AttendanceModule role={auth.role} />
      ) : (
        <UsersModule auth={auth} />
      )}
    </PortalShell>
  );
}

function CalculatorWorkspace({ initialTab = "calc" }: { initialTab?: "calc" | "prices" }) {
  const portalAuth = usePortalAuth();
  const canEditPricing = portalAuth
    ? canAccessModuleForUser(portalAuth.role, "pricing", portalAuth.permissions)
    : false;
  const [p, setP] = useState<Inputs>(initialInputs);
  const [prices, setPrices] = useState<Prices>({
    __profit: 15,
    __labor: 0,
    [sheetDensityKey]: defaultSheetDensity,
  } as Prices);
  const [pricesReady, setPricesReady] = useState(false);
  const [priceUpdatedAt, setPriceUpdatedAt] = useState<PriceTimestamps>({});
  const [selected, setSelected] = useState<Selection>(defaultSelection);
  const [calculationShown, setCalculationShown] = useState(false);
  const [specsLoaded, setSpecsLoaded] = useState(false);
  const [skylightPattern, setSkylightPattern] = useState<"all" | "alternate" | "custom">("all");
  const [cropType, setCropType] = useState("صیفی‌جات");
  const [customCropType, setCustomCropType] = useState("");
  const [climate, setClimate] = useState(defaultClimate);
  const [appliedPadHeight, setAppliedPadHeight] = useState(0);
  const [metalType, setMetalType] = useState<MetalType>("factory");
  const [gutterSlope, setGutterSlope] = useState(DEFAULT_GUTTER_SLOPE);
  const [tab, setTab] = useState<
    "calc" | "design" | "site" | "prices" | "purchase" | "invoice" | "sent" | "suppliers"
  >(initialTab);
  const [newProformaSignal, setNewProformaSignal] = useState(0);
  const [newProformaNotice, setNewProformaNotice] = useState("");
  const [sentProformas, setSentProformas] = useState<SentProforma[]>([]);
  const [sentProformaError, setSentProformaError] = useState("");
  const [logisticsSnapshotError, setLogisticsSnapshotError] = useState("");
  const [projectLocation, setProjectLocation] = useState<ProjectLocation>(emptyProjectLocation);
  const [projectLocationError, setProjectLocationError] = useState("");
  const calculationResultsRef = useRef<HTMLElement>(null);
  useEffect(() => {
    try {
      const s = localStorage.getItem(KEY);
      if (s) setPrices({ [sheetDensityKey]: defaultSheetDensity, ...JSON.parse(s) });
    } catch {
      /* ignore */
    }
    try {
      const s = localStorage.getItem(PRICE_TIMESTAMPS_KEY);
      if (s) {
        const parsed = priceTimestampsSchema.safeParse(JSON.parse(s));
        if (parsed.success) setPriceUpdatedAt(parsed.data);
      }
    } catch {
      /* Legacy prices retain unknown dates. */
    }
    // Shared cloud copy wins over the local cache so every device sees the same rates.
    supabase
      .from("shared_prices")
      .select("prices, timestamps")
      .eq("id", "company")
      .maybeSingle()
      .then(({ data }) => {
        if (!data) return;
        const cloud = data.prices as Record<string, number>;
        if (Object.keys(cloud).length) {
          setPrices({
            __profit: 15,
            __labor: 0,
            [sheetDensityKey]: defaultSheetDensity,
            ...cloud,
          } as Prices);
          localStorage.setItem(KEY, JSON.stringify(cloud));
        } else {
          const local = localStorage.getItem(KEY);
          if (local && canEditPricing)
            void supabase
              .from("shared_prices")
              .update({
                prices: JSON.parse(local),
                timestamps: JSON.parse(localStorage.getItem(PRICE_TIMESTAMPS_KEY) ?? "{}"),
                updated_at: new Date().toISOString(),
              })
              .eq("id", "company");
        }
        const parsed = priceTimestampsSchema.safeParse(data.timestamps);
        if (parsed.success && Object.keys(parsed.data).length) setPriceUpdatedAt(parsed.data);
      })
      .then(
        () => setPricesReady(true),
        () => setPricesReady(true),
      );
  }, [canEditPricing]);
  useEffect(() => {
    if (!portalAuth?.userId) return;
    let active = true;
    const userId = portalAuth.userId;
    void (async () => {
      const { data, error } = await supabase
        .from("sent_proformas")
        .select("*")
        .order("created_at", { ascending: false });
      if (!active) return;
      if (error) {
        console.error("Unable to load sent proformas from the server.", error);
        setSentProformaError("خواندن فهرست پیش‌فاکتورهای ارسال‌شده از سرور انجام نشد.");
        return;
      }
      let rows = (Array.isArray(data) ? data : []) as Record<string, unknown>[];
      if (rows.length === 0) {
        // انتقال یک‌بارهٔ فهرست قدیمی ذخیره‌شده در مرورگر به سرور.
        try {
          const legacy = parseSentProformas(localStorage.getItem(SENT_PROFORMAS_KEY));
          if (legacy.length > 0) {
            const payload = legacy.map((record) => ({
              ...record,
              user_id: userId,
              created_at: record.sentAt,
              updated_at: record.sentAt,
            }));
            const { error: insertError } = await supabase.from("sent_proformas").insert(payload);
            if (!insertError) {
              localStorage.removeItem(SENT_PROFORMAS_KEY);
              rows = payload as unknown as Record<string, unknown>[];
            }
          }
        } catch (cause) {
          console.error("Unable to migrate browser sent proformas to the server.", cause);
        }
      }
      if (!active) return;
      const parsed = sentProformasSchema.safeParse(rows);
      if (!parsed.success) {
        console.error("Stored sent proformas are invalid.", parsed.error);
        setSentProformaError("فهرست پیش‌فاکتورهای ارسال‌شده در سرور ساختار معتبر ندارد.");
        return;
      }
      setSentProformas(parsed.data);
      setSentProformaError("");
    })();
    return () => {
      active = false;
    };
  }, [portalAuth?.userId]);
  useEffect(() => {
    try {
      const saved = localStorage.getItem(SITE_LOCATION_KEY);
      if (saved !== null) setProjectLocation(parseSavedProjectLocation(JSON.parse(saved)));
    } catch (cause) {
      console.error("Unable to load the saved project location.", cause);
      setProjectLocationError(
        "محدودهٔ ذخیره‌شدهٔ پروژه قابل خواندن نیست؛ مکان‌یابی را دوباره انجام دهید.",
      );
    }
  }, []);
  const saveProjectLocation = (location: ProjectLocation) => {
    try {
      localStorage.setItem(SITE_LOCATION_KEY, JSON.stringify(location));
      setProjectLocation(location);
      setProjectLocationError("");
    } catch (cause) {
      console.error("Unable to save the project location.", cause);
      setProjectLocationError(
        "محدوده دریافت شد اما ذخیره نشد؛ فضای ذخیره‌سازی مرورگر را بررسی کنید.",
      );
      throw new Error("محدودهٔ پروژه در مرورگر ذخیره نشد.");
    }
  };
  const markProformaAsSent = async (draft: SentProformaDraft): Promise<string | null> => {
    const userId = portalAuth?.userId;
    if (!userId) return "برای ثبت پیش‌فاکتور باید وارد حساب خود شوید.";
    let record: SentProforma;
    try {
      record = createSentProforma(draft);
      addSentProforma(sentProformas, record);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "ثبت پیش‌فاکتور انجام نشد.";
      setSentProformaError(message);
      return message;
    }
    const now = new Date().toISOString();
    const { error } = await supabase.from("sent_proformas").insert({
      ...record,
      user_id: userId,
      created_at: now,
      updated_at: now,
    });
    if (error) {
      console.error("Unable to save the sent proforma on the server.", error);
      setSentProformaError("ثبت پیش‌فاکتور روی سرور انجام نشد؛ دوباره تلاش کنید.");
      return "ثبت پیش‌فاکتور در فهرست انجام نشد.";
    }
    setSentProformas((previous) => [record, ...previous]);
    setSentProformaError("");
    return null;
  };
  const updateSentRecord = (id: string, update: Partial<SentProformaUpdate>) => {
    let next: SentProforma[];
    try {
      next = updateSentProforma(sentProformas, id, update);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "به‌روزرسانی پیگیری انجام نشد.";
      console.error("Unable to update sent proforma follow-up.", cause);
      setSentProformaError(message);
      return;
    }
    setSentProformas(next);
    const record = next.find((item) => item.id === id);
    if (!record) return;
    void supabase
      .from("sent_proformas")
      .update({
        followUpRequired: record.followUpRequired,
        followUpResult: record.followUpResult,
        actionStatus: record.actionStatus,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .then(({ error }) => {
        if (error) {
          console.error("Unable to update the sent proforma on the server.", error);
          setSentProformaError("ذخیرهٔ تغییرات پیگیری روی سرور انجام نشد.");
        } else {
          setSentProformaError("");
        }
      });
  };
  const pushTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pushCloud = (patch: { prices?: Prices; timestamps?: PriceTimestamps }) => {
    if (!canEditPricing) return;
    if (patch.prices) pending.current.prices = patch.prices;
    if (patch.timestamps) pending.current.timestamps = patch.timestamps;
    clearTimeout(pushTimer.current);
    pushTimer.current = setTimeout(() => {
      const body = { ...pending.current, updated_at: new Date().toISOString() };
      pending.current = {};
      void supabase.from("shared_prices").update(body).eq("id", "company");
    }, 600);
  };
  const pending = useRef<{ prices?: Prices; timestamps?: PriceTimestamps }>({});
  const savePrices = (np: Prices) => {
    if (!canEditPricing) return;
    setPrices(np);
    localStorage.setItem(KEY, JSON.stringify(np));
    pushCloud({ prices: np });
  };
  const stampPrice = (key: string, value: number | undefined) =>
    setPriceUpdatedAt((previous) => {
      if (!canEditPricing) return previous;
      const next = recordPriceUpdate(previous, key, value, Date.now());
      localStorage.setItem(PRICE_TIMESTAMPS_KEY, JSON.stringify(next));
      pushCloud({ timestamps: next });
      return next;
    });

  const proformaSpecs = useMemo<ProformaSpecs>(
    () => ({
      p,
      selected,
      climate,
      appliedPadHeight,
      cropType,
      customCropType,
      metalType,
      gutterSlope,
      projectLocation,
    }),
    [p, selected, climate, appliedPadHeight, cropType, customCropType, metalType, gutterSlope, projectLocation],
  );
  const applyProformaSpecs = (restored: ProformaSpecs) => {
    setP({ ...initialInputs, ...restored.p });
    setSelected({ ...defaultSelection, ...restored.selected });
    setClimate({ ...defaultClimate, ...restored.climate });
    setAppliedPadHeight(
      Number.isFinite(restored.appliedPadHeight) ? restored.appliedPadHeight : 0,
    );
    setCropType(restored.cropType || "صیفی‌جات");
    setCustomCropType(restored.customCropType ?? "");
    setMetalType(restored.metalType === "plated" ? "plated" : "factory");
    setGutterSlope(
      Number.isFinite(restored.gutterSlope) ? restored.gutterSlope : DEFAULT_GUTTER_SLOPE,
    );
    if (restored.projectLocation) {
      setProjectLocation(restored.projectLocation);
      try {
        localStorage.setItem(SITE_LOCATION_KEY, JSON.stringify(restored.projectLocation));
      } catch {
        /* موقعیت ذخیره نشد؛ مقدار روی سرور همراه پیش‌فاکتور می‌ماند. */
      }
    }
    setDraftErrors({});
    setCalculationShown(true);
  };

  // مشخصات ثبت‌شدهٔ سازه برای هر حساب روی سرور می‌ماند و با بازگشت به صفحهٔ محاسبات
  // (حتی پس از خروج از این بخش یا بستن مرورگر) همان مقادیر بازیابی می‌شود.
  useEffect(() => {
    const userId = portalAuth?.userId;
    if (!userId) {
      setSpecsLoaded(true);
      return;
    }
    let active = true;
    setSpecsLoaded(false);
    void (async () => {
      try {
        const { data, error } = await supabase
          .from("calculator_specs")
          .select("*")
          .eq("user_id", userId)
          .limit(1);
        if (!active) return;
        if (error) {
          console.error("Unable to load calculator specs from the server.", error);
          // وقتی خواندن از سرور انجام نشد، ذخیرهٔ خودکار هم فعال نمی‌شود تا مقادیر
          // پیش‌فرض جای مشخصات ذخیره‌شده روی سرور را نگیرد.
          return;
        }
        const row = Array.isArray(data) ? data[0] : data;
        const saved =
          row && typeof row === "object"
            ? calculatorSpecsFromRow(row as Record<string, unknown>)
            : null;
        if (saved) {
          applyProformaSpecs(saved.specs);
          setSkylightPattern(saved.skylightPattern);
          setCalculationShown(saved.calculationShown);
        }
        if (active) setSpecsLoaded(true);
      } catch (cause) {
        console.error("Unable to load calculator specs from the server.", cause);
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [portalAuth?.userId]);

  const latestSpecs = useRef<{ userId: string; state: CalculatorSpecsState } | null>(null);
  const saveSpecsRow = (userId: string, state: CalculatorSpecsState) =>
    supabase.from("calculator_specs").upsert(
      {
        id: userId,
        user_id: userId,
        specs: state.specs,
        skylight_pattern: state.skylightPattern,
        calculation_shown: state.calculationShown,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" },
    );
  useEffect(() => {
    const userId = portalAuth?.userId;
    if (!userId || !specsLoaded) {
      latestSpecs.current = null;
      return;
    }
    const state: CalculatorSpecsState = { specs: proformaSpecs, skylightPattern, calculationShown };
    latestSpecs.current = { userId, state };
    const timer = setTimeout(() => {
      void saveSpecsRow(userId, state).then(({ error }) => {
        if (error) {
          console.error("Unable to save calculator specs on the server.", error);
          return;
        }
        // تا وقتی ذخیره کامل نشده، آخرین تغییر برای ارسال هنگام خروج نگه داشته می‌شود.
        if (latestSpecs.current?.userId === userId && latestSpecs.current.state === state) {
          latestSpecs.current = null;
        }
      });
    }, 500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [portalAuth?.userId, specsLoaded, proformaSpecs, skylightPattern, calculationShown]);
  useEffect(() => {
    const flush = () => {
      const latest = latestSpecs.current;
      if (!latest) return;
      latestSpecs.current = null;
      void fetch("/api/db", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          table: "calculator_specs",
          action: "upsert",
          rows: [
            {
              id: latest.userId,
              user_id: latest.userId,
              specs: latest.state.specs,
              skylight_pattern: latest.state.skylightPattern,
              calculation_shown: latest.state.calculationShown,
              updated_at: new Date().toISOString(),
            },
          ],
          onConflict: "id",
        }),
        keepalive: true,
      }).catch((cause) => console.error("Unable to flush calculator specs.", cause));
    };
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);

  const [draftErrors, setDraftErrors] = useState<Partial<Record<DimensionKey, string>>>({});
  const errors = {
    ...dimensionErrors(p),
    ...Object.fromEntries(
      Object.entries(draftErrors).filter(
        ([key, value]) =>
          value &&
          (key !== "skylightSpans" || p.skylight) &&
          (key !== "corridorWidth" || hasCorridor(p)),
      ),
    ),
  };
  const invalidDimensions = Object.keys(errors).length > 0;
  const validity = (key: DimensionKey) => (error: string | undefined) =>
    setDraftErrors((old) => {
      if (old[key] === error) return old;
      const next = { ...old };
      if (error) next[key] = error;
      else delete next[key];
      return next;
    });
  const quote = useMemo(
    () =>
      invalidDimensions
        ? emptyQuote(["ابعاد نامعتبر هستند؛ ابتدا ورودی‌های مشخص‌شده را اصلاح کنید."], metalType)
        : calculateQuote(p, selected, climate, prices, prices.__profit || 0, metalType, {
            padProposalHeight: appliedPadHeight,
          }),
    [p, selected, climate, prices, metalType, invalidDimensions, appliedPadHeight],
  );
  useEffect(() => {
    try {
      const snapshot = quote.groups.flatMap((group) =>
        group.materials.map((material) => {
          const baseKey = material.priceKey.replace(/__(factory|plated)$/, "");
          const sourceWeight = /×\s*([\d۰-۹٠-٩٫.]+)\s*کیلو\s*\/\s*متر/.exec(material.source)?.[1];
          const sourceLength = /طول\s*([\d۰-۹٠-٩٫,]+)/.exec(material.source)?.[1];
          const pieceLength = /[×x*]\s*([\d۰-۹٠-٩٫.]+)\s*متر/.exec(material.source)?.[1];
          const parseNumber = (value: string | undefined) => {
            if (!value) return null;
            const number = Number(normalizeDateDigits(value.replace(/,/g, "")).replace(/٫/g, "."));
            return Number.isFinite(number) && number > 0 ? number : null;
          };
          const pipeSize = /لوله\s*(\d+).*?ضخامت\s*(\d+(?:\.\d+)?)/.exec(
            normalizeDateDigits(material.title).replace(/٫/g, "."),
          );
          const standardPipeWeight =
            pipeSize && material.unit === "متر"
              ? pipeWeightKgPerMetre(
                  Number(pipeSize[1]),
                  Number(pipeSize[2]),
                  prices[sheetDensityKey] ?? defaultSheetDensity,
                )
              : null;
          const kgPerUnit =
            material.unit === "کیلو"
              ? null
              : (prices[metalWeightKey(baseKey)] ??
                parseNumber(sourceWeight) ??
                standardPipeWeight);
          const sourceLengthValue = parseNumber(sourceLength);
          return {
            id: material.id,
            group: group.title,
            title: material.title,
            quantity: material.qty,
            unit: material.unit,
            source: material.source,
            kgPerUnit: kgPerUnit ?? null,
            lengthMetres: parseNumber(pieceLength),
            totalLengthMetres:
              material.unit === "متر" ? (sourceLengthValue ?? material.qty) : sourceLengthValue,
          };
        }),
      );
      localStorage.setItem(LOGISTICS_BOM_STORAGE_KEY, JSON.stringify(snapshot));
      setLogisticsSnapshotError("");
    } catch (cause) {
      console.error("Unable to save the current BOM snapshot for logistics.", cause);
      try {
        localStorage.removeItem(LOGISTICS_BOM_STORAGE_KEY);
      } catch (cleanupError) {
        console.error("Unable to remove a stale logistics BOM snapshot.", cleanupError);
      }
      setLogisticsSnapshotError("ذخیرهٔ مترهٔ جاری برای برآورد لجستیک انجام نشد.");
    }
  }, [quote, prices]);
  const m2 = area(p);
  const total = quote.total;
  const invoiceAmounts = quoteProformaAmounts(quote, p.coveringMaterial, p);
  // توصیه‌ها از خروجی واقعی موتور v38 می‌آیند تا با اقلام محاسبه‌شده (کوره ۲۵۰/۳۰۰ هزار، فن و پد) تناقض نداشته باشند.
  const recommendations = useMemo(() => {
    if (invalidDimensions) return [];
    const recs: ReturnType<typeof equipmentRecommendations> = [];
    const d = quote.diagnostics;
    if (d.heatingKcal && d.furnaceCount) {
      recs.push({
        id: "heating",
        group: "heating",
        title: "مشعل و کوره هوای گرم",
        detail: `${fa(d.furnaceCount)} دستگاه کوره هوای گرم (بار طرح ${fa(d.heatingKcal)} کیلوکالری‌برساعت) با مشعل متناسب؛ ظرفیت هر دستگاه در اقلام گرمایش آمده است.`,
      });
    }
    if (d.padArea > 0) {
      recs.push({
        id: "pad",
        group: "cooling",
        title: "پد سلولزی",
        detail: `سطح پد ${fa(d.padArea, 1)} متر مربع با ارتفاع ${fa(d.padHeight, 1)} متر؛ منبع آب ${fa(d.tankSize ?? d.tankLitres)} لیتر.`,
      });
    }
    return recs;
  }, [quote, invalidDimensions]);
  const missing = quote.missing.length;
  const missingPriceKeys = new Set(quote.missing.map((material) => material.priceKey));
  const missingByGroup = quote.groups.reduce<Partial<Record<QuoteId, number>>>((counts, group) => {
    const count = new Set(
      group.materials
        .filter((material) => missingPriceKeys.has(material.priceKey))
        .map((material) => material.priceKey),
    ).size;
    if (count > 0) {
      const id = group.id === "corridor" ? "structure" : group.id;
      counts[id] = (counts[id] ?? 0) + count;
    }
    return counts;
  }, {});
  const intendedCrop =
    cropType === "سایر" && customCropType.trim() ? customCropType.trim() : cropType;
  const priceFields = quotePriceFields(quote, [...workbookPrices, ...extraPrices]);
  const set = <K extends keyof Inputs>(k: K, v: Inputs[K]) =>
    setP((o) => ({
      ...o,
      [k]: v,
      ...(k === "spans" && typeof v === "number" && p.skylight && skylightPattern !== "custom"
        ? {
            skylightSpans: skylightPattern === "all" ? v : Math.ceil(v / 2),
          }
        : {}),
      ...(k === "length" && typeof v === "number" && !corridorAvailable(v)
        ? { reverseCorridor: false }
        : {}),
    }));
  const metalTypeFields = (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold">نوع لوله و پروفیل</h3>
      <div className="grid grid-cols-2 gap-2">
        {(["factory", "plated"] as const).map((type) => (
          <Button
            key={type}
            variant={metalType === type ? "default" : "outline"}
            className="h-11 rounded-md"
            aria-pressed={metalType === type}
            onClick={() => setMetalType(type)}
          >
            {metalLabels[type]}
          </Button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        واحد لوله و پروفیل: {metalType === "factory" ? "متر طول" : "کیلوگرم"}
      </p>
    </div>
  );
  const renderGroupDetails = (group: QuoteId) => {
    if (group === "structure") {
      return (
        <div className="space-y-4">
          {metalTypeFields}
          <Field label="نوع سازه">
            <Seg
              value={p.structure}
              onChange={(v) => set("structure", v)}
              options={[
                ["spanish", "اسپانیایی"],
                ["iranian", "ایرانی"],
              ]}
            />
          </Field>
          <Toggle
            label="پنجره سقفی"
            checked={p.skylight}
            onChange={(v) => {
              set("skylight", v);
              if (v) {
                setSkylightPattern("all");
                set("skylightSpans", p.spans);
              }
            }}
          />
          {p.skylight && (
            <div className="space-y-3 border-r-2 border-primary pr-4">
              <Field label="الگوی دهانه‌های پنجره‌دار">
                <Seg
                  value={skylightPattern}
                  onChange={(value) => {
                    const pattern = value as typeof skylightPattern;
                    setSkylightPattern(pattern);
                    if (pattern === "all") set("skylightSpans", p.spans);
                    if (pattern === "alternate") set("skylightSpans", Math.ceil(p.spans / 2));
                  }}
                  options={[
                    ["all", "همه دهانه‌ها"],
                    ["alternate", "یک‌درمیان"],
                    ["custom", "تعداد مشخص"],
                  ]}
                />
              </Field>
              {skylightPattern === "custom" ? (
                <Field label="تعداد دهانه دارای پنجره">
                  <Num
                    label="تعداد دهانه دارای پنجره"
                    value={p.skylightSpans}
                    min={1}
                    integer
                    max={p.spans}
                    error={errors.skylightSpans}
                    onValidityChange={validity("skylightSpans")}
                    onChange={(v) => set("skylightSpans", v)}
                  />
                </Field>
              ) : (
                <p className="text-xs text-muted-foreground">
                  پنجره برای {fa(p.skylightSpans)} دهانه در نظر گرفته می‌شود؛ مترهٔ پنجرهٔ بخشی از
                  دهانه‌ها نیازمند تأیید است.
                </p>
              )}
              <Field label="نوع پنجره">
                <Seg
                  value={p.skylightButterfly ? "b" : "s"}
                  onChange={(v) => set("skylightButterfly", v === "b")}
                  options={[
                    ["b", "دوطرفه"],
                    ["s", "یک‌طرفه"],
                  ]}
                />
              </Field>
            </div>
          )}
        </div>
      );
    }
    if (group === "cover") {
      return (
        <div className="space-y-3">
          <Field label="نوع پوشش سقف و بدنه">
            <Seg
              value={p.coveringMaterial ?? "plastic-roof-polycarbonate-walls"}
              onChange={(value) => set("coveringMaterial", value)}
              options={[
                ["plastic-roof-and-walls", "سقف و بدنه پلاستیک"],
                ["plastic-roof-polycarbonate-walls", "سقف پلاستیک، بدنه پلی‌کربنات"],
              ]}
            />
          </Field>
        </div>
      );
    }
    if (group === "rollup" && !selected.structure) return metalTypeFields;
    return null;
  };

  useWebMCP({
    name: "read_current_quote",
    description:
      "Read the quote groups, totals and unresolved warnings currently visible on the calculation screen; amounts are thousand toman, not an issuance approval.",
    annotations: { readOnlyHint: true, untrustedContentHint: true },
    enabled: tab === "calc",
    execute: () =>
      runWebMCPTool("read_current_quote", () => {
        if (invalidDimensions) throw new Error("ابعاد نامعتبر هستند؛ محاسبه متوقف است.");
        return [
          `${p.spans} دهانه × ${p.width} متر؛ طول کل ${totalLength(p)} متر؛ مساحت ${quote.squareMetres} متر مربع`,
          `مبلغ کل ${toThousandToman(quote.total)} هزار تومان؛ قیمت ثبت‌نشده: ${quote.missing.length}`,
          ...quote.groups.map(
            (g) => `${g.id}: ${g.title} — ${toThousandToman(g.amount)} هزار تومان`,
          ),
          ...quote.issues.map((issue) => `هشدار: ${issue}`),
          ...recommendations.map((rec) => `پیشنهاد: ${rec.title} — ${rec.detail}`),
          "این نتیجه مجوز صدور یا تأیید نهایی مهندسی نیست.",
        ].join("\n");
      }),
  });

  return (
    <div
      dir="rtl"
      className={`min-h-screen bg-background font-body text-foreground ${tab === "calc" ? "calculation-screen" : tab === "invoice" ? "invoice-active" : tab === "purchase" ? "purchase-active" : ""}`}
    >
      <header className="border-t-4 border-t-primary border-b border-border bg-card shadow-soft print:hidden">
        <div className="mx-auto max-w-6xl px-4">
          <div className="flex min-w-0 items-center gap-5 py-4 sm:gap-7">
            <img
              src="/icons/kk-emblem-192.png"
              alt="لوگوی کیان کشت یاران توس"
              width={226}
              height={122}
              className="h-16 w-32 shrink-0 object-contain sm:h-20 sm:w-40"
            />
            <div className="min-w-0 border-r border-border pr-5 sm:pr-7">
              <h1 className="font-display text-lg font-extrabold text-primary sm:text-2xl">
                متره
              </h1>
            </div>
          </div>
          <nav
            aria-label="بخش‌های سامانه"
            className="flex flex-wrap items-center gap-1.5 border-t border-border py-2"
          >
            {(
              [
                "calc",
                "design",
                "site",
                ...(canEditPricing ? ["prices" as const] : []),
                "invoice",
                "sent",
                "purchase",
                ...(portalAuth &&
                canAccessModuleForUser(portalAuth.role, "suppliers", portalAuth.permissions)
                  ? (["suppliers"] as const)
                  : []),
              ] as const
            ).map((t) => (
              <Button
                key={t}
                variant={tab === t ? "default" : "ghost"}
                aria-current={tab === t ? "page" : undefined}
                onClick={() => setTab(t)}
                className="h-9 min-w-0 gap-1 rounded-md px-2 text-xs transition-colors sm:h-10 sm:gap-2 sm:px-3 sm:text-sm"
              >
                {t === "calc" ? (
                  <Calculator className="size-4 shrink-0" />
                ) : t === "design" ? (
                  <Ruler className="size-4 shrink-0" />
                ) : t === "site" ? (
                  <MapPinned className="size-4 shrink-0" />
                ) : t === "prices" ? (
                  <Tags className="size-4 shrink-0" />
                ) : t === "purchase" ? (
                  <ClipboardCheck className="size-4 shrink-0" />
                ) : t === "sent" ? (
                  <CircleCheck className="size-4 shrink-0" />
                ) : t === "suppliers" ? (
                  <Store className="size-4 shrink-0" />
                ) : (
                  <FileText className="size-4 shrink-0" />
                )}
                <span className="whitespace-nowrap text-center leading-5">
                  {t === "calc"
                    ? "محاسبه"
                    : t === "design"
                      ? "طراحی"
                      : t === "site"
                        ? "زمین"
                        : t === "invoice"
                          ? "صدور پیش‌فاکتور"
                          : t === "sent"
                            ? "پیش‌فاکتورهای ارسال‌شده"
                            : t === "purchase"
                              ? "لیست خرید"
                              : t === "suppliers"
                                ? "تأمین‌کنندگان"
                                : "قیمت"}
                </span>
              </Button>
            ))}
          </nav>
          {logisticsSnapshotError && (
            <p role="alert" className="pb-2 text-sm text-destructive">
              {logisticsSnapshotError}
            </p>
          )}
        </div>
      </header>

      {tab === "suppliers" ? (
        portalAuth && <SuppliersModule role={portalAuth.role} />
      ) : tab === "sent" ? (
        <SentProformas
          records={sentProformas}
          error={sentProformaError}
          onUpdate={updateSentRecord}
        />
      ) : tab === "purchase" ? (
        <main>
          {invalidDimensions ? (
            <p role="alert" className="mx-auto max-w-6xl p-6 text-destructive">
              ابتدا ابعاد نامعتبر را در تب محاسبه اصلاح کنید.
            </p>
          ) : (
            <PurchaseList p={p} quote={quote} />
          )}
        </main>
      ) : tab === "invoice" ? (
        <main className="invoice-main mx-auto max-w-6xl px-4 py-6">
          {invalidDimensions ? (
            <p role="alert" className="border-r-4 border-destructive bg-card p-5 text-destructive">
              صدور پیش‌فاکتور متوقف است؛ ابعاد نامعتبر را در تب محاسبه اصلاح کنید.
            </p>
          ) : (
            <>
              <section className="mb-6 space-y-4 rounded-2xl border border-border bg-card p-5">
                <Stat
                  label="قیمت مترمربع برآورد"
                  value={
                    m2 > 0
                      ? `${fa(toThousandToman(invoiceAmounts.total / 10 / m2), 3)} هزار تومان`
                      : "—"
                  }
                />
              </section>
              <Proforma
                p={p}
                prices={prices}
                pricesReady={pricesReady}
                gutterSlope={gutterSlope}
                projectLocation={projectLocation}
                intendedCrop={intendedCrop}
                specs={proformaSpecs}
                onApplySpecs={applyProformaSpecs}
                onMarkSent={markProformaAsSent}
                newProformaSignal={newProformaSignal}
                onNewProformaSignalConsumed={() => setNewProformaSignal(0)}
              />
            </>
          )}
        </main>
      ) : tab !== "prices" ? (
        <main
          className={
            tab === "calc"
              ? "calc-workspace mx-auto max-w-5xl space-y-8 px-4 py-8"
              : "mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[340px_1fr]"
          }
        >
          <aside
            className={`min-w-0 space-y-6 print:hidden ${tab === "calc" ? "" : "lg:self-start"}`}
            aria-label={tab === "calc" ? "ورودی‌های محاسبه" : undefined}
          >
            {tab === "calc" && (
              <div className="calc-intro flex flex-wrap items-end justify-between gap-5 border-b border-border pb-6">
                <div>
                  <p className="mb-2 flex items-center gap-2 text-xs font-semibold text-muted-foreground"><ScanLine className="size-4 text-primary" /> مشخصات پروژه</p>
                  <h2 className="font-display text-3xl font-extrabold">محاسبات گلخانه</h2>
                </div>
                <div className="calc-intro-metric flex items-center gap-4">
                  <span className="calc-live" data-state={invalidDimensions ? "idle" : "live"} key={invalidDimensions ? "idle" : m2} role="status"><span className="calc-live-dot" />{invalidDimensions ? "در انتظار ابعاد معتبر" : "محاسبه زنده"}</span>
                  <Ruler className="size-6" />
                  <div><p className="text-xs text-muted-foreground">مساحت پروژه</p><p className="mt-1 font-display text-2xl font-bold">{invalidDimensions ? "—" : <CalculationNumber value={m2} />} <span className="text-xs font-medium text-muted-foreground">متر مربع</span></p></div>
                </div>
              </div>
            )}
            <div className="space-y-4 border-b border-border pb-6">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-primary">
                <Ruler className="size-5" />
                ابعاد و مشخصات
              </h2>
              <Field label="عرض هر دهانه">
                <Seg
                  value={String(p.width)}
                  onChange={(v) => set("width", Number(v) as SpanWidth)}
                  options={[
                    ["8", "۸ متر"],
                    ["9", "۹ متر"],
                    ["9.6", "۹٫۶ متر"],
                  ]}
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="تعداد دهانه">
                  <Num
                    label="تعداد دهانه"
                    value={p.spans}
                    min={1}
                    integer
                    error={errors.spans}
                    onValidityChange={validity("spans")}
                    onChange={(v) => set("spans", v)}
                  />
                </Field>
                <Field label="طول (متر)">
                  <Num
                    label="طول (متر)"
                    value={p.length}
                    min={5}
                    error={errors.length}
                    onValidityChange={validity("length")}
                    onChange={(v) => set("length", v)}
                  />
                </Field>
              </div>
              {corridorAvailable(p.length) && (
                <div className="space-y-3 border-y border-border py-3">
                  <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
                    <Checkbox
                      checked={hasCorridor(p)}
                      onCheckedChange={(value) => set("reverseCorridor", value === true)}
                    />
                    وجود کوریدور معکوس
                  </label>
                  {hasCorridor(p) && (
                    <>
                      <Field label="عرض کوریدور (متر)">
                        <Num
                          label="عرض کوریدور (متر)"
                          value={corridorWidth(p)}
                          min={0}
                          exclusiveMin
                          error={errors.corridorWidth}
                          onValidityChange={validity("corridorWidth")}
                          onChange={(value) => set("corridorWidth", value)}
                        />
                      </Field>
                      <p className="text-sm">
                        دو سازهٔ {fa(p.length / 2, 2)} متری، هرکدام {fa(p.spans)} دهانه · طول کل با
                        کوریدور: {fa(totalLength(p), 2)} متر
                      </p>
                      <p className="text-sm" data-testid="corridor-specs">
                        کوریدور تک‌دهانه: {fa(p.spans * p.width, 2)} × {fa(corridorWidth(p), 2)} متر
                        · پنجره سقفی {corridorDoubleWindow(p.length) ? "دوطرفه" : "یک‌طرفه"}
                      </p>
                    </>
                  )}
                </div>
              )}
              <Field label="ارتفاع زیر ناودان">
                <select
                  value={p.columnHeight}
                  onChange={(e) => set("columnHeight", Number(e.target.value))}
                  className="h-11 w-full rounded-md border border-input bg-card px-3 font-semibold outline-none focus:border-primary focus:ring-2 focus:ring-ring/20"
                >
                  {[2.5, 3, 3.5, 4, 4.5, 5].map((h) => (
                    <option key={h} value={h}>
                      {fa(h, 1)} متر
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="نوع محصول موردنظر کارفرما">
                <select
                  value={cropType}
                  onChange={(event) => setCropType(event.target.value)}
                  className="h-11 w-full rounded-md border border-input bg-card px-3 font-semibold outline-none focus:border-primary focus:ring-2 focus:ring-ring/20"
                >
                  {[
                    "صیفی‌جات",
                    "سبزی و صیفی",
                    "گل شاخه‌بریده",
                    "گل و گیاه زینتی",
                    "نهال و نشاء",
                    "توت‌فرنگی و محصولات مشابه",
                    "گیاهان دارویی",
                    "سایر",
                  ].map((crop) => (
                    <option key={crop} value={crop}>
                      {crop}
                    </option>
                  ))}
                </select>
                {cropType === "سایر" && (
                  <input
                    aria-label="نام محصول"
                    value={customCropType}
                    onChange={(event) => setCustomCropType(event.target.value)}
                    placeholder="نام محصول را بنویسید"
                    className="mt-2 h-11 w-full rounded-md border border-input bg-card px-3"
                  />
                )}
              </Field>
            </div>
            {tab === "calc" && (
              <QuoteControls
                selected={selected}
                onSelect={(next) => setSelected(next)}
                climate={climate}
                onClimate={setClimate}
                profit={prices.__profit || 0}
                onProfit={(v) => savePrices({ ...prices, __profit: v })}
                canEditPricing={canEditPricing}
                renderGroupDetails={renderGroupDetails}
                missingByGroup={missingByGroup}
                onOpenPrices={() => {
                  if (canEditPricing) setTab("prices");
                }}
              />
            )}
            {tab === "calc" && (
              <div className="space-y-2 border-t border-border pt-4">
                {invalidDimensions && (
                  <p role="alert" className="text-sm text-destructive">
                    برای ادامه، خطاهای ابعاد مشخص‌شده را اصلاح کنید.
                  </p>
                )}
                <Button
                  type="button"
                  variant="outline"
                  className="w-full gap-2"
                  disabled={invalidDimensions}
                  onClick={() => {
                    setNewProformaSignal((value) => value + 1);
                    setNewProformaNotice(
                      "قیمت‌های این پیش‌فاکتور با نرخ‌های جاری شرکت هم‌تراز شد؛ شمارهٔ پیش‌فاکتور تغییر نکرد.",
                    );
                  }}
                >
                  <FileText className="size-4" />
                  هم‌تراز کردن قیمت این پیش‌فاکتور با نرخ‌های جاری
                </Button>
                {newProformaNotice && (
                  <p className="text-xs leading-6 text-muted-foreground" role="status">
                    {newProformaNotice}
                  </p>
                )}
                <Button
                  type="button"
                  size="lg"
                  className="calc-submit w-full gap-3"
                  disabled={invalidDimensions}
                  onClick={() => {
                    setCalculationShown(true);
                    requestAnimationFrame(() =>
                      calculationResultsRef.current?.scrollIntoView({
                        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
                        block: "start",
                      }),
                    );
                  }}
                >
                  <Calculator className="size-5" />
                  {calculationShown ? "به‌روزرسانی و مشاهدهٔ محاسبات" : "ثبت مشخصات و محاسبه سازه"}
                  <ArrowUpLeft className="size-5" />
                </Button>
              </div>
            )}
          </aside>

          {tab === "calc" ? (
            calculationShown ? (
              <section ref={calculationResultsRef} className="calc-results scroll-mt-4 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-primary">مرحلهٔ دوم</p>
                    <h2 className="font-display text-xl font-bold">نتیجهٔ محاسبه و متره</h2>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" })}
                  >
                    <PencilLine className="size-4" />
                    ویرایش مشخصات ورودی
                  </Button>
                </div>
                {invalidDimensions && (
                  <div
                    role="alert"
                    className="border-r-4 border-destructive bg-card p-4 text-sm font-semibold text-destructive"
                  >
                    محاسبه قیمت متوقف است؛ ابعاد مشخص‌شده را اصلاح کنید.
                  </div>
                )}
                <div className="grid gap-3 sm:grid-cols-2">
                  <Stat label="مساحت" value={<><CalculationNumber value={m2} /> م²</>} />
                  <Stat
                    label="ابعاد کل"
                    value={`${fa(p.spans * p.width, 1)} × ${fa(totalLength(p), 2)} متر`}
                  />
                </div>
                <div className="calc-total bg-primary p-6 text-primary-foreground shadow-elegant">
                  <p className="text-sm opacity-80">
                    مبلغ کل متره و برآورد (با {fa(prices.__profit || 0)}٪ سود)
                  </p>
                  <p className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1 font-display text-3xl font-extrabold">
                    {invalidDimensions ? "—" : <CalculationNumber value={toThousandToman(total)} decimals={3} />}
                    <span className="text-sm font-medium opacity-80">هزار تومان</span>
                  </p>
                  {missing > 0 && (
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => {
                        if (canEditPricing) setTab("prices");
                      }}
                      className="mt-4 h-auto whitespace-normal px-3 py-2 text-xs font-semibold"
                    >
                      قیمت {fa(missing)} قلم ثبت نشده — ثبت قیمت
                    </Button>
                  )}
                </div>
                {quote.issues.length > 0 && (
                  <div className="border-y border-border py-3 text-sm text-destructive">
                    <h3 className="font-bold">موارد نیازمند تأیید قبل از صدور</h3>
                    <ul className="mt-2 list-inside list-disc space-y-1">
                      {quote.issues.map((issue) => (
                        <li key={issue}>{issue}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {recommendations.length > 0 && (
                  <section
                    aria-label="پیشنهاد هوشمند تجهیزات"
                    className="rounded-lg border border-border bg-card p-4 shadow-soft"
                  >
                    <h3 className="font-display font-bold">
                      پیشنهاد هوشمند تجهیزات برای متراژ {fa(quote.squareMetres, 1)} متر مربع
                    </h3>
                    <ul className="mt-2 list-inside list-disc space-y-1 text-sm">
                      {recommendations.map((rec) => (
                        <li key={rec.id}>
                          <span className="font-semibold">{rec.title}:</span> {rec.detail}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                {selected.cooling && climate.region !== "hot-humid" && (quote.diagnostics.padProposals?.length ?? 0) > 0 && (
                  <section
                    aria-label="پیشنهادهای ارتفاع پد"
                    className="rounded-lg border border-border bg-card p-4 shadow-soft"
                  >
                    <h3 className="font-display font-bold">دو پیشنهاد ارتفاع پد</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      پد سرتاسری سازه پیشنهاد می‌شود؛ انحراف از مساحت علمی محاسبه در شرح هر گزینه آمده است.
                    </p>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      {quote.diagnostics.padProposals!.map((proposal) => (
                        <div key={proposal.height} className="rounded-md border border-border p-3">
                          <p className="text-sm font-semibold">
                            ارتفاع {fa(proposal.height, 1)} متر · سطح {fa(proposal.area, 1)} متر مربع
                          </p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            انحراف از مقدار علمی: {fa(proposal.devPct, 1)}٪
                            {proposal.applied ? " · در حال استفاده" : ""}
                          </p>
                          {!proposal.applied && (
                            <Button
                              type="button"
                              variant="outline"
                              className="mt-2 h-9"
                              onClick={() => setAppliedPadHeight(proposal.height)}
                            >
                              اعمال این پیشنهاد
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>
                )}
                {quote.groups.length === 0 && (
                  <p className="py-8 text-center text-muted-foreground">
                    هیچ قلمی برای پیش‌فاکتور انتخاب نشده است.
                  </p>
                )}
                {quote.groups.some((group) =>
                  group.materials.some((material) => /^__sheet_[236]mm$/.test(material.priceKey)),
                ) && (
                  <section
                    aria-label="وزن ورق اتصالات"
                    className="space-y-3 border-y border-border py-4"
                  >
                    <h3 className="font-bold">ورق خام اتصالات پروژه</h3>
                    <p className="text-xs text-muted-foreground">
                      چگالی محاسباتی: {fa(prices[sheetDensityKey] ?? defaultSheetDensity)} کیلو/متر
                      مکعب · قبل از پانچ، بدون پرت برش
                    </p>
                    <div className="grid gap-3 sm:grid-cols-3">
                      {([2, 3, 6] as const).map((thickness) => (
                        <Stat
                          key={thickness}
                          label={`ورق ${fa(thickness)} میل`}
                          value={`${fa(
                            quote.groups
                              .flatMap((group) => group.materials)
                              .filter((material) => material.priceKey === sheetRateKey(thickness))
                              .reduce((sum, material) => sum + material.qty, 0),
                            3,
                          )} کیلو`}
                        />
                      ))}
                    </div>
                  </section>
                )}
                {quote.groups.map((g) => (
                  <div
                    key={g.id}
                    data-testid={`bom-${g.id}`}
                    className="overflow-hidden rounded-lg border border-border bg-card shadow-soft"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-secondary px-5 py-3">
                      <h3 className="font-display font-bold">{g.title}</h3>
                      <span className="text-sm">
                        <CalculationNumber value={toThousandToman(g.amount)} decimals={3} /> هزار تومان ·{" "}
                        <CalculationNumber value={toThousandToman(g.rate)} decimals={3} /> هزار تومان / م²
                      </span>
                    </div>
                    <ul className="divide-y divide-border">
                      {g.materials.map((m) => (
                        <li
                          key={m.id}
                          className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold">{m.title}</p>
                            <details className="text-xs text-muted-foreground">
                              <summary className="cursor-pointer">مرجع محاسبه</summary>
                              <p dir="auto">{m.source}</p>
                            </details>
                          </div>
                          <div className="text-left">
                            <p className="font-bold tabular-nums">
                              {fa(m.qty, 2)} <span className="text-xs font-normal">{m.unit}</span>
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {prices[m.priceKey] === undefined
                                ? "بدون قیمت"
                                : `${fa(toThousandToman(m.amount), 3)} هزار تومان`}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ul>
                    <div className="flex flex-wrap justify-between gap-2 border-t border-border px-5 py-2 text-xs text-muted-foreground">
                      <span>مصالح: {fa(toThousandToman(g.base), 3)} هزار تومان</span>
                      <span>
                        سود {fa(prices.__profit || 0, 1)}٪:{" "}
                        {fa(toThousandToman(g.amount - g.base), 3)} هزار تومان
                      </span>
                    </div>
                  </div>
                ))}
              </section>
            ) : (
              <section className="calc-pending flex items-center justify-center gap-3 border-y border-border py-6 text-muted-foreground">
                <Layers className="size-5" />
                <h2 className="text-sm font-medium">در انتظار محاسبه</h2>
              </section>
            )
          ) : tab === "site" ? (
            <section>
              <SitePlan
                p={p}
                gutterSlope={gutterSlope}
                onGutterSlopeChange={setGutterSlope}
                projectLocation={projectLocation}
                locationError={projectLocationError}
                onProjectLocationChange={saveProjectLocation}
              />
            </section>
          ) : tab === "design" ? (
            <section className="min-w-0">
              <GreenhouseDrawings
                p={p}
                gutterSlope={gutterSlope}
                onGutterSlopeChange={setGutterSlope}
              />
            </section>
          ) : null}
        </main>
      ) : (
        <main className="mx-auto max-w-3xl space-y-4 px-4 py-6">
          <p className="text-sm text-muted-foreground">واحد قیمت‌ها: هزار تومان</p>
          <h2 className="font-display text-xl font-bold">قیمت‌گذاری مصالح</h2>
          <p className="text-sm text-muted-foreground">
            سازه {p.structure === "iranian" ? "ایرانی" : "اسپانیایی"}
          </p>
          <div className="flex flex-wrap gap-2">
            {(["factory", "plated"] as const).map((type) => (
              <Button
                key={type}
                variant={metalType === type ? "default" : "outline"}
                aria-pressed={metalType === type}
                onClick={() => setMetalType(type)}
              >
                {metalLabels[type]}
              </Button>
            ))}
          </div>
          {invalidDimensions ? (
            <p role="alert" className="py-8 text-center text-destructive">
              ابتدا ابعاد نامعتبر را در تب محاسبه اصلاح کنید.
            </p>
          ) : priceFields.length === 0 ? (
            <p className="py-8 text-center text-muted-foreground">
              هیچ قلمی برای پیش‌فاکتور انتخاب نشده است.
            </p>
          ) : (
            <MaterialPrices
              fields={priceFields}
              prices={prices}
              updatedAt={priceUpdatedAt}
              onConfirm={(key) => {
                const value = prices[key];
                if (value !== undefined) stampPrice(key, value);
              }}
              onChange={(key, value) => {
                const next = { ...prices };
                if (value === undefined) delete next[key];
                else next[key] = value;
                savePrices(next);
                if (isPriceValue(key)) stampPrice(key, value);
              }}
            />
          )}
        </main>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block min-w-0 space-y-2">
      <span className="text-sm font-semibold text-foreground">{label}</span>
      {children}
    </label>
  );
}
function Seg<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: [T, string][];
}) {
  return (
    <div className="flex gap-1 rounded-md border border-border bg-secondary/50 p-1">
      {options.map(([v, l]) => (
        <Button
          type="button"
          key={v}
          variant={value === v ? "default" : "ghost"}
          aria-pressed={value === v}
          onClick={() => onChange(v)}
          className="h-9 min-w-0 flex-1 rounded-md px-2 text-sm font-semibold"
        >
          {l}
        </Button>
      ))}
    </div>
  );
}
function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <Button
      type="button"
      role="switch"
      aria-checked={checked}
      variant="outline"
      onClick={() => onChange(!checked)}
      className="h-12 w-full justify-between rounded-md px-3 text-sm font-semibold"
    >
      {label}
      <span
        className={`relative h-5 w-9 rounded-full transition ${checked ? "bg-primary" : "bg-muted"}`}
      >
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full bg-card transition-all ${checked ? "left-0.5" : "left-[18px]"}`}
        />
      </span>
    </Button>
  );
}
function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-soft">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 font-display text-xl font-bold">{value}</p>
    </div>
  );
}
