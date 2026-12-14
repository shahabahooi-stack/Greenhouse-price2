import type { ReactNode } from "react";

export function Notice({ children, error = false }: { children: string; error?: boolean }) {
  return (
    <p
      role={error ? "alert" : "status"}
      className={`rounded-xl border px-4 py-3 text-sm leading-6 ${
        error
          ? "border-destructive/30 bg-destructive/5 text-destructive"
          : "border-primary/15 bg-primary/5 text-primary"
      }`}
    >
      {children}
    </p>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5 text-sm font-semibold">
      <span>{label}</span>
      {children}
    </label>
  );
}
