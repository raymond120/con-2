import * as React from "react";
import { cn } from "@/lib/utils";

export function Empty({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center gap-3 py-16 px-6",
        className,
      )}
    >
      {icon ? (
        <div className="size-12 rounded-2xl grad-peach-soft flex items-center justify-center text-[#8A4F11]">
          {icon}
        </div>
      ) : null}
      <div className="display text-h3 text-foreground">{title}</div>
      {description ? (
        <div className="text-body text-muted max-w-sm leading-relaxed">{description}</div>
      ) : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
