import * as React from "react";
import { cn } from "@/lib/utils";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
}: {
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("flex items-end justify-between gap-6 mb-8", className)}>
      <div>
        {eyebrow ? (
          <div className="text-caption uppercase tracking-[0.18em] text-primary mb-3">
            {eyebrow}
          </div>
        ) : null}
        <h1 className="display text-h1 md:text-display text-foreground">{title}</h1>
        {description ? (
          <p className="text-body-lg text-muted mt-2 max-w-xl leading-relaxed">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </header>
  );
}
