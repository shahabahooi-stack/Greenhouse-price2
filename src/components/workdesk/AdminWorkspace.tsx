import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FaDateInput } from "@/components/ui/fa-date-input";
import type { PortalAuth } from "@/components/portal/auth-context";
import { appRoles, roleLabels } from "@/integrations/supabase/roles";
import { faDate, workdeskActionLabels, type WorkdeskAction } from "@/lib/workdesk";
import {
  deleteSubstitute,
  saveOrgUnit,
  savePermission,
  saveProfileOrg,
  saveSubstitute,
  toApiError,
  type ApiError,
} from "./api";
import type { WorkdeskBundle } from "./WorkDeskCenter";
import { Chip, Empty, ErrorNotice, Field, Panel, PersonSelect, SelectInput, TextInput } from "./ui";
import { cn } from "@/lib/utils";

type Props = {
  auth: PortalAuth;
  data: WorkdeskBundle;
  nameOf: (id: string | null | undefined) => string;
  refresh: () => Promise<void>;
  setError: (error: ApiError) => void;
};

const actions = Object.keys(workdeskActionLabels) as WorkdeskAction[];
const matrixRoles = appRoles;

export function AdminWorkspace({ auth, data, refresh, setError }: Props) {
  const [localError, setLocalError] = useState<ApiError>(null);
  const [matrix, setMatrix] = useState(() =>
    Object.fromEntries(
      matrixRoles.map((role) => [
        role,
        Object.fromEntries(
          actions.map((action) => [
            action,
            data.matrix.find((row) => row.role === role && row.action === action)?.allowed ?? role === "admin",
          ]),
        ),
      ]),
    ) as Record<string, Record<string, boolean>>,
  );

  const toggle = async (role: string, action: WorkdeskAction) => {
    const next = !matrix[role]?.[action];
    setMatrix((previous) => ({ ...previous, [role]: { ...previous[role], [action]: next } }));
    try {
      await savePermission(role, action, next);
      await refresh();
    } catch (cause) {
      setMatrix((previous) => ({ ...previous, [role]: { ...previous[role], [action]: !next } }));
      const error = toApiError(cause, "ذخیرهٔ دسترسی انجام نشد.");
      setLocalError(error);
      setError(error);
    }
  };

  return (
    <div className="space-y-4">
      {localError && <ErrorNotice error={localError} onClose={() => setLocalError(null)} />}

      <Panel
        title="ماتریس دسترسی"
        subtitle="چه نقشی چه کاری در میز کار انجام دهد؛ نامهٔ محرمانه با RLS هم محدود شده است"
      >
        <div className="overflow-auto rounded-xl border border-border/60">
          <table className="w-full min-w-[720px] text-right text-[11px]">
            <thead className="bg-secondary/70">
              <tr className="text-muted-foreground">
                <th className="px-2 py-2 font-semibold">دسترسی</th>
                {matrixRoles.map((role) => (
                  <th key={role} className="px-2 py-2 font-semibold">
                    {roleLabels[role]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {actions.map((action) => (
                <tr key={action}>
                  <td className="px-2 py-1.5 font-semibold">{workdeskActionLabels[action]}</td>
                  {matrixRoles.map((role) => {
                    const checked = matrix[role]?.[action] ?? false;
                    return (
                      <td key={role} className="px-2 py-1.5 text-center">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={checked}
                          aria-label={`${workdeskActionLabels[action]} — ${roleLabels[role]}`}
                          onClick={() => void toggle(role, action)}
                          className={cn(
                            "size-5 rounded-md border text-[10px] font-bold transition-colors",
                            checked
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border bg-background text-transparent hover:border-primary/50",
                          )}
                        >
                          ✓
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-[10px] text-muted-foreground">
          نقش «مدیر ارشد» همیشه همهٔ دسترسی‌ها را دارد؛ نقش «ناظر» فقط‌خواندنی است.
        </p>
      </Panel>

      <OrgPanel data={data} refresh={refresh} setError={setError} />

      <PersonnelPanel data={data} refresh={refresh} setError={setError} />

      <SubstitutePanel auth={auth} data={data} refresh={refresh} setError={setError} />

      <Panel title="پیوست و فضای ذخیره" subtitle="بخش Storage عمداً در این مرحله تنظیم نشده است">
        <div className="space-y-2 text-xs text-muted-foreground">
          <p>
            آپلود فایل، bucket خصوصی و لینک دانلود امضاشده در تنظیمات لاوابل/سوپابیس ساخته می‌شود. تا آن زمان
            شمارهٔ مدرک و پیوست متنی در فرم‌ها ثبت می‌شود.
          </p>
          <div className="flex flex-wrap gap-1.5">
            <Chip className="bg-amber-500/12 text-amber-700 dark:text-amber-300">bucket: workdesk-files</Chip>
            <Chip className="bg-amber-500/12 text-amber-700 dark:text-amber-300">حجم مجاز: ۲۵ مگابایت</Chip>
            <Chip className="bg-amber-500/12 text-amber-700 dark:text-amber-300">سیاست: دسترسی بر اساس نامه/پروژه</Chip>
          </div>
        </div>
      </Panel>
    </div>
  );
}

function OrgPanel({
  data,
  refresh,
  setError,
}: {
  data: WorkdeskBundle;
  refresh: () => Promise<void>;
  setError: (error: ApiError) => void;
}) {
  const [name, setName] = useState("");
  const [parentId, setParentId] = useState("");
  const [bundleError, setBundleError] = useState<ApiError>(null);

  return (
    <Panel
      title="واحدهای سازمانی"
      subtitle="ساختار درختی واحدها برای سمت و گزارش‌گیری"
      actions={
        <Button
          size="sm"
          className="gap-1.5 rounded-xl"
          disabled={!name.trim()}
          onClick={async () => {
            try {
              await saveOrgUnit({ name: name.trim(), parentId: parentId || null });
              setName("");
              setParentId("");
              await refresh();
            } catch (cause) {
              const error = toApiError(cause, "ثبت واحد سازمانی انجام نشد.");
              setBundleError(error);
              setError(error);
            }
          }}
        >
          <Plus className="size-4" /> واحد جدید
        </Button>
      }
    >
      {bundleError && <ErrorNotice error={bundleError} onClose={() => setBundleError(null)} />}
      <div className="grid gap-2 sm:grid-cols-3">
        <TextInput value={name} onChange={(event) => setName(event.target.value)} placeholder="نام واحد" aria-label="نام واحد" />
        <SelectInput
          value={parentId}
          onChange={setParentId}
          ariaLabel="واحد بالادست"
          options={[{ value: "", label: "بدون واحد بالادست" }, ...data.orgUnits.map((unit) => ({ value: unit.id, label: unit.name }))]}
        />
        <p className="text-[11px] text-muted-foreground">
          {data.orgUnits.length ? `${data.orgUnits.length} واحد ثبت شده است.` : "هنوز واحدی ثبت نشده است."}
        </p>
      </div>
      {data.orgUnits.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {data.orgUnits.map((unit) => (
            <li key={unit.id}>
              <Chip>
                {unit.parent_id ? "↳ " : ""}
                {unit.name}
              </Chip>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function PersonnelPanel({
  data,
  refresh,
  setError,
}: {
  data: WorkdeskBundle;
  refresh: () => Promise<void>;
  setError: (error: ApiError) => void;
}) {
  return (
    <Panel title="سمت، واحد و مدیر مستقیم" subtitle="برای مسیر تشدید و دیدن نامهٔ محرمانه توسط مدیر">
      {data.people.length === 0 ? (
        <Empty>پرسنلی ثبت نشده است.</Empty>
      ) : (
        <ul className="max-h-[50vh] space-y-1.5 overflow-y-auto">
          {data.people.map((person) => (
            <PersonRow key={person.user_id} person={person} data={data} refresh={refresh} setError={setError} />
          ))}
        </ul>
      )}
    </Panel>
  );
}

function PersonRow({
  person,
  data,
  refresh,
  setError,
}: {
  person: WorkdeskBundle["people"][number];
  data: WorkdeskBundle;
  refresh: () => Promise<void>;
  setError: (error: ApiError) => void;
}) {
  const [position, setPosition] = useState(person.position ?? "");
  const [unitId, setUnitId] = useState(person.org_unit_id ?? "");
  const [managerId, setManagerId] = useState(person.manager_id ?? "");
  const [saving, setSaving] = useState(false);
  const dirty =
    position !== (person.position ?? "") ||
    unitId !== (person.org_unit_id ?? "") ||
    managerId !== (person.manager_id ?? "");

  return (
    <li className="grid gap-2 rounded-xl border border-border/60 bg-card/60 p-2 text-xs sm:grid-cols-[1.2fr_1fr_1fr_1fr_auto] sm:items-end">
      <div className="min-w-0">
        <p className="truncate font-semibold">{person.display_name || person.email}</p>
        <p className="text-[10px] text-muted-foreground">{person.status === "active" ? "فعال" : "غیرفعال"}</p>
      </div>
      <TextInput
        value={position}
        onChange={(event) => setPosition(event.target.value)}
        placeholder="سمت"
        aria-label={`سمت ${person.display_name}`}
        className="h-9"
      />
      <SelectInput
        value={unitId}
        onChange={setUnitId}
        className="h-9"
        ariaLabel={`واحد ${person.display_name}`}
        options={[{ value: "", label: "بدون واحد" }, ...data.orgUnits.map((unit) => ({ value: unit.id, label: unit.name }))]}
      />
      <SelectInput
        value={managerId}
        onChange={setManagerId}
        className="h-9"
        ariaLabel={`مدیر مستقیم ${person.display_name}`}
        options={[
          { value: "", label: "بدون مدیر" },
          ...data.people
            .filter((item) => item.user_id !== person.user_id && item.status === "active")
            .map((item) => ({ value: item.user_id, label: item.display_name || item.email })),
        ]}
      />
      <Button
        size="sm"
        variant={dirty ? "default" : "outline"}
        className="h-9 rounded-xl"
        disabled={!dirty || saving}
        onClick={async () => {
          setSaving(true);
          try {
            await saveProfileOrg({
              userId: person.user_id,
              position,
              orgUnitId: unitId || null,
              managerId: managerId || null,
            });
            await refresh();
          } catch (cause) {
            setError(toApiError(cause, "ذخیرهٔ اطلاعات پرسنلی انجام نشد."));
          } finally {
            setSaving(false);
          }
        }}
      >
        ذخیره
      </Button>
    </li>
  );
}

function SubstitutePanel({
  auth,
  data,
  refresh,
  setError,
}: {
  auth: PortalAuth;
  data: WorkdeskBundle;
  refresh: () => Promise<void>;
  setError: (error: ApiError) => void;
}) {
  const [userId, setUserId] = useState(auth.userId);
  const [substituteId, setSubstituteId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");
  const [localError, setLocalError] = useState<ApiError>(null);

  return (
    <Panel
      title="جانشین در زمان مرخصی"
      subtitle="ارجاع‌های جدید در بازهٔ مرخصی به جانشین می‌رود و «به‌جای فلانی» ثبت می‌شود"
      actions={
        <Button
          size="sm"
          className="gap-1.5 rounded-xl"
          disabled={!substituteId || !startDate || !endDate || userId === substituteId}
          onClick={async () => {
            try {
              await saveSubstitute({ userId, substituteId, startDate, endDate, reason });
              setSubstituteId("");
              setStartDate("");
              setEndDate("");
              setReason("");
              await refresh();
            } catch (cause) {
              const error = toApiError(cause, "ثبت جانشین انجام نشد.");
              setLocalError(error);
              setError(error);
            }
          }}
        >
          <Plus className="size-4" /> ثبت جانشین
        </Button>
      }
    >
      {localError && <ErrorNotice error={localError} onClose={() => setLocalError(null)} />}
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <Field label="برای">
          <PersonSelect value={userId} onChange={setUserId} people={data.people} />
        </Field>
        <Field label="جانشین">
          <PersonSelect value={substituteId} onChange={setSubstituteId} people={data.people} exclude={userId} />
        </Field>
        <Field label="از تاریخ">
          <FaDateInput value={startDate} onChange={setStartDate} ariaLabel="شروع جانشینی" />
        </Field>
        <Field label="تا تاریخ">
          <FaDateInput value={endDate} onChange={setEndDate} ariaLabel="پایان جانشینی" />
        </Field>
        <Field label="دلیل">
          <TextInput value={reason} onChange={(event) => setReason(event.target.value)} placeholder="مرخصی" />
        </Field>
      </div>
      {data.substitutes.length > 0 && (
        <ul className="mt-3 space-y-1 text-xs">
          {data.substitutes.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-secondary/40 px-2 py-1">
              <span>
                {data.people.find((person) => person.user_id === item.user_id)?.display_name ?? "—"} ←{" "}
                {data.people.find((person) => person.user_id === item.substitute_id)?.display_name ?? "—"}
                <span className="mr-2 text-muted-foreground">
                  {faDate(item.start_date)} تا {faDate(item.end_date)} {item.reason && `· ${item.reason}`}
                </span>
              </span>
              <Button
                size="sm"
                variant="ghost"
                className="h-7 rounded-lg text-destructive"
                aria-label="حذف جانشین"
                onClick={async () => {
                  try {
                    await deleteSubstitute(item.id);
                    await refresh();
                  } catch (cause) {
                    setError(toApiError(cause, "حذف جانشین انجام نشد."));
                  }
                }}
              >
                <Trash2 className="size-3.5" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
