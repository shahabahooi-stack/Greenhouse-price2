import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { quoteItems, type Selection, type Climate, type QuoteId } from "@/lib/workbook-metrage";
import {
  ListChecks,
  Percent,
  Layers,
  PanelsTopLeft,
  Fan,
  Snowflake,
  ArrowUpDown,
  Flame,
  Droplets,
  BrickWall,
  Wrench,
  Truck,
} from "lucide-react";

const itemIcons = {
  structure: Layers,
  cover: PanelsTopLeft,
  fan: Fan,
  cooling: Snowflake,
  rollup: ArrowUpDown,
  heating: Flame,
  mist: Droplets,
  irrigation: Droplets,
  construction: BrickWall,
  installation: Wrench,
  transport: Truck,
};

export function QuoteControls({
  selected,
  onSelect,
  climate,
  onClimate,
  profit,
  onProfit,
  canEditPricing,
  renderGroupDetails,
  missingByGroup,
  onOpenPrices,
}: {
  selected: Selection;
  onSelect: (s: Selection, changed: QuoteId) => void;
  climate: Climate;
  onClimate: (c: Climate) => void;
  profit: number;
  onProfit: (n: number) => void;
  canEditPricing: boolean;
  renderGroupDetails: (group: QuoteId) => ReactNode;
  missingByGroup: Partial<Record<QuoteId, number>>;
  onOpenPrices: () => void;
}) {
  const climateGroup = (["fan", "cooling", "rollup", "cover", "mist"] as const).find(
    (group) => selected[group],
  );
  const numberField = (
    label: string,
    key: "altitude" | "light" | "temperatureRise" | "effectiveHeight",
  ) => (
    <label className="block min-w-0 space-y-1">
      <span className="text-xs font-medium leading-4 text-muted-foreground">{label}</span>
      <input
        type="number"
        step="any"
        value={climate[key]}
        min={0}
        disabled
        aria-disabled="true"
        onChange={(e) => onClimate({ ...climate, [key]: Math.max(0, Number(e.target.value)) })}
        className="h-9 w-full cursor-not-allowed rounded-md border border-input bg-muted px-2 text-sm tabular-nums text-muted-foreground opacity-70"
      />
    </label>
  );
  return (
    <div className="space-y-4 border-t border-border pt-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-primary">
          <ListChecks className="size-5" />
          بخش‌های موردنیاز
        </h2>
        <span className="text-xs font-medium text-muted-foreground">
          {new Intl.NumberFormat("fa-IR").format(
            quoteItems.filter((item) => selected[item.id]).length,
          )}{" "}
          انتخاب
        </span>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {quoteItems.map((item) => {
          const Icon = itemIcons[item.id];
          const climateDependent = ["fan", "cooling", "rollup", "cover", "mist"].includes(item.id);
          const missingCount = missingByGroup[item.id] ?? 0;
          return (
            <div
              key={item.id}
              className={`calc-selection rounded-lg border p-2 transition-colors ${selected[item.id] ? "border-primary/40 bg-primary/5" : "border-border bg-card hover:bg-secondary/50"}`}
              data-selected={selected[item.id]}
            >
              <label className="flex cursor-pointer items-center gap-2">
                <Checkbox
                  className="size-4 shrink-0"
                  checked={selected[item.id]}
                  onCheckedChange={(v) => onSelect({ ...selected, [item.id]: v === true }, item.id)}
                  aria-label={`انتخاب ${item.title}`}
                />
                <span className="flex min-w-0 items-center gap-2">
                  <Icon
                    className={`size-4 shrink-0 ${selected[item.id] ? "text-primary" : "text-muted-foreground"}`}
                  />
                  <span className="text-sm font-semibold leading-5">{item.title}</span>
                </span>
              </label>
              {selected[item.id] && (
                <div className="calc-selection-details mt-2 space-y-2 border-t border-border pt-2.5 [&_button[role=switch]]:h-9 [&_button[role=switch]]:px-2 [&_button[role=switch]]:text-xs [&_input:not([type=checkbox])]:h-9 [&_input:not([type=checkbox])]:px-2 [&_input:not([type=checkbox])]:text-sm [&_label]:space-y-1 [&_label>span]:text-xs [&_select]:h-9 [&_select]:px-2 [&_select]:py-1 [&_select]:text-sm">
                  {renderGroupDetails(item.id)}
                  {missingCount > 0 && (
                    <div className="calc-price-warning rounded-md border border-border bg-secondary p-2 text-xs text-secondary-foreground">
                      <p className="leading-5">
                        نرخ {new Intl.NumberFormat("fa-IR").format(missingCount)} قلم از این بخش ثبت
                        نشده است.
                      </p>
                      {canEditPricing ? (
                        <Button
                          type="button"
                          variant="link"
                          className="h-auto min-h-7 whitespace-normal px-0 text-xs text-secondary-foreground"
                          onClick={onOpenPrices}
                        >
                          رفتن به ثبت قیمت‌های این متره
                        </Button>
                      ) : (
                        <p className="mt-1 leading-5">ثبت نرخ این قلم فقط برای مدیر سامانه فعال است.</p>
                      )}
                    </div>
                  )}
                  {climateDependent && climateGroup === item.id && (
                    <div className="space-y-2 rounded-md border border-border/70 bg-background/70 p-2">
                      <h3 className="text-xs font-semibold">شرایط اقلیمی مؤثر بر متره</h3>
                      <label className="block space-y-1 text-sm">
                        <span>اقلیم منطقه</span>
                        <select
                          className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
                          value={climate.region ?? "hot-dry"}
                          onChange={(e) => onClimate({ ...climate, region: e.target.value })}
                        >
                          <option value="hot-dry">گرم و خشک</option>
                          <option value="hot-humid">گرم و شرجی</option>
                        </select>
                      </label>
                      <p className="text-[11px] leading-4 text-muted-foreground">
                        در موتور فعلی، اگر «سرمایش» در اقلیم شرجی انتخاب شود، به فوگر تبدیل می‌شود؛ تیک مه‌پاش در هر دو اقلیم مستقل و قابل محاسبه است.
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        {numberField("ارتفاع از دریا (متر)", "altitude")}
                        {numberField("نور منطقه (کیلو لوکس)", "light")}
                        {numberField("اختلاف دمای پد تا فن", "temperatureRise")}
                        {numberField("ارتفاع مؤثر هوا (متر)", "effectiveHeight")}
                      </div>
                      <p className="text-[11px] leading-4 text-muted-foreground">
                        ارتفاع از دریا، نور، اختلاف دما و ارتفاع مؤثر فعلاً در فرمول فعال متره اثری ندارند و برای جلوگیری از برداشت اشتباه غیرفعال شده‌اند.
                      </p>
                      {["fan", "cooling", "rollup", "cover"].filter(
                        (group) => selected[group as keyof Selection],
                      ).length > 1 && (
                        <p className="text-[11px] leading-4 text-muted-foreground">
                          انتخاب اقلیم برای همهٔ بخش‌های مرتبطِ انتخاب‌شده، از جمله مه‌پاش، مشترک است.
                        </p>
                      )}
                    </div>
                  )}
                  {climateDependent && climateGroup !== item.id && (
                    <p className="text-[11px] leading-4 text-muted-foreground">
                      شرایط اقلیمی مشترک را در بخش «
                      {quoteItems.find((group) => group.id === climateGroup)?.title}» وارد کنید.
                    </p>
                  )}
                  {item.id === "heating" && (
                    <div className="space-y-2 rounded-md border border-border/70 bg-background/70 p-2">
                      <h3 className="text-xs font-semibold">مشخصات گرمایش</h3>
                      <label className="block space-y-1 text-sm">
                        <span>روش گرمایش (غیرفعال در متره فعلی)</span>
                        <select
                          disabled
                          aria-disabled="true"
                          className="h-9 w-full cursor-not-allowed rounded-md border border-input bg-muted px-2 text-sm text-muted-foreground opacity-70"
                          value={climate.heatingMode}
                          onChange={(e) => onClimate({ ...climate, heatingMode: e.target.value })}
                        >
                          <option value="standard">استاندارد (حالت ثبت‌شده)</option>
                          <option value="ordinary">معمولی (گزینهٔ قدیمی)</option>
                        </select>
                      </label>
                      <label className="block space-y-1 text-sm">
                        <span>پوشش مبنای گرمایش</span>
                        <select
                          disabled
                          aria-disabled="true"
                          className="h-9 w-full cursor-not-allowed rounded-md border border-input bg-muted px-2 text-sm text-muted-foreground opacity-70"
                          value={climate.heatingCover}
                          onChange={(e) => onClimate({ ...climate, heatingCover: e.target.value })}
                        >
                          <option value="plastic">پلاستیک</option>
                          <option value="polycarbonate">پلی کربنات</option>
                          <option value="glass">شیشه</option>
                        </select>
                      </label>
                      <p className="text-xs leading-5 text-muted-foreground">
                        روش گرمایش و پوشش مبنای آن در موتور فعلی اعمال نمی‌شوند؛ دمای طرح فعلی ثابت است.
                      </p>
                      <label className="block space-y-1 text-sm">
                        <span>توان مشعل (کیلوکالری)</span>
                        <select
                          className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
                          value={climate.burnerPower}
                          onChange={(e) =>
                            onClimate({ ...climate, burnerPower: Number(e.target.value) })
                          }
                        >
                          {[300000, 250000].map((v) => (
                            <option key={v} value={v}>
                              {v}
                            </option>
                          ))}
                          {climate.burnerPower === 150000 && (
                            <option value={150000} disabled>
                              ۱۵۰٬۰۰۰ (گزینهٔ قدیمی؛ در محاسبه معادل ۲۵۰٬۰۰۰)
                            </option>
                          )}
                        </select>
                      </label>
                      <p className="text-[11px] leading-4 text-muted-foreground">
                        این انتخاب فقط سقف ظرفیت کورهٔ مؤثر در متره را بین ۲۵۰ و ۳۰۰ هزار کیلوکالری مشخص می‌کند؛ گزینه‌های قدیمی دیگر در محاسبه اثر ندارند.
                      </p>
                    </div>
                  )}
                  {item.id === "cover" && (
                    <div className="space-y-2 rounded-md border border-border/70 bg-background/70 p-2">
                      <h3 className="text-xs font-semibold">مشخصات پلاستیک پوشش</h3>
                      <label className="block space-y-1 text-sm">
                        <span>درصد ضد UV پلاستیک ۲۲۰ میکرون</span>
                        <select
                          className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
                          value={climate.uv ?? "10%"}
                          onChange={(e) => onClimate({ ...climate, uv: e.target.value })}
                        >
                          <option value="5%">UV ‏۵٪</option>
                          <option value="10%">UV ‏۱۰٪</option>
                        </select>
                      </label>
                      <p className="text-[11px] leading-4 text-muted-foreground">
                        پلاستیک با مواد ضدچکه (آنتی‌دراپ) و آنتی‌فوگ انتخاب می‌شود؛ درصد UV در شرح پیش‌فاکتور می‌آید.
                      </p>
                    </div>
                  )}
                  {item.id === "irrigation" && (
                    <p role="status" className="text-xs leading-5 text-muted-foreground">
                      مترهٔ آبیاری تا زمان تأیید فرمول‌ها و اقلام اختصاصی محاسبه نمی‌شود.
                    </p>
                  )}
                  {item.id === "construction" && (
                    <p className="text-xs leading-5 text-muted-foreground">
                      مقدار بتن و بلوک از ابعاد و ارتفاع واردشده محاسبه می‌شود؛ نرخ هرکدام را در تب
                      قیمت وارد کنید.
                    </p>
                  )}
                  {item.id === "installation" && (
                    <p className="text-xs leading-5 text-muted-foreground">
                      مقدار نصب از مساحت سازه محاسبه می‌شود؛ نرخ نصب را در تب قیمت وارد کنید.
                    </p>
                  )}
                  {item.id === "transport" && (
                    <p className="text-xs leading-5 text-muted-foreground">
                      مقدار ساخت و حمل از مساحت محاسبه می‌شود؛ نرخ آن در متره می‌آید اما در
                      پیش‌فاکتور نمایش داده نمی‌شود.
                    </p>
                  )}
                  {item.id === "mist" && (
                    <p className="text-xs leading-5 text-muted-foreground">
                      مقادیر مه‌پاش از ابعاد واردشده محاسبه می‌شوند؛ نرخ هر قلم را در تب قیمت وارد
                      کنید.
                    </p>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {canEditPricing && <details className="border-y border-border py-3">
        <summary className="cursor-pointer text-sm font-semibold">تنظیم درصد سود برآورد</summary>
        <label className="mt-3 block space-y-2 text-sm">
          <span className="flex items-center gap-2 font-semibold">
            <Percent className="size-4 text-primary" />
            درصد سود همه اقلام
          </span>
          <div className="relative">
            <input
              aria-label="درصد سود همه اقلام"
              type="number"
              min={0}
              step="0.1"
              value={profit}
              onChange={(e) => onProfit(Math.max(0, Number(e.target.value)))}
              className="h-12 w-full rounded-md border border-input bg-card px-4 pl-10 text-lg font-bold tabular-nums outline-none focus:border-primary focus:ring-2 focus:ring-ring/20"
            />
            <span className="pointer-events-none absolute left-4 top-3 text-lg text-muted-foreground">
              ٪
            </span>
          </div>
        </label>
      </details>}
    </div>
  );
}
