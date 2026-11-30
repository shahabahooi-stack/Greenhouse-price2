import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Glass card used across the landing page. */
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
    <Tag className={cn("kk-panel rounded-2xl", hover && "kk-panel-hover", className)}>
      {children}
    </Tag>
  );
}

/** Section eyebrow + heading + description, wired to aria-labelledby. */
export function SectionHeading({
  id,
  eyebrow,
  title,
  description,
  align = "right",
}: {
  id: string;
  eyebrow: string;
  title: string;
  description?: string;
  align?: "right" | "center";
}) {
  return (
    <div className={cn("max-w-2xl", align === "center" && "mx-auto text-center")}>
      <p className="text-xs font-semibold tracking-[0.16em] text-[#6ee7b7]">{eyebrow}</p>
      <h2 id={id} className="mt-3 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
        {title}
      </h2>
      {description ? (
        <p className="mt-3 text-sm leading-relaxed text-[#a7b3ab] sm:text-base">{description}</p>
      ) : null}
    </div>
  );
}
