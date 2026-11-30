import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Glassmorphic panel used by every card on the page. */
export function Panel({
  children,
  className,
  hover = false,
  as: Tag = "div",
}: {
  children: ReactNode;
  className?: string;
  hover?: boolean;
  as?: "div" | "article" | "li" | "section";
}) {
  return (
    <Tag className={cn("ax-panel rounded-2xl", hover && "ax-panel-hover", className)}>{children}</Tag>
  );
}

/** Section eyebrow + heading + optional description, wired to aria-labelledby. */
export function SectionHeading({
  id,
  eyebrow,
  title,
  description,
  align = "left",
}: {
  id: string;
  eyebrow: string;
  title: ReactNode;
  description?: string;
  align?: "left" | "center";
}) {
  return (
    <div className={cn("max-w-2xl", align === "center" && "mx-auto text-center")}>
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#a78bfa]">{eyebrow}</p>
      <h2
        id={id}
        className="mt-3 text-2xl font-semibold tracking-tight text-[#f1f3fb] sm:text-3xl"
      >
        {title}
      </h2>
      {description ? (
        <p className="mt-3 text-sm leading-relaxed text-[#a3acc2] sm:text-base">{description}</p>
      ) : null}
    </div>
  );
}
