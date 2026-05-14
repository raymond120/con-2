import * as React from "react";
import { cn } from "@/lib/utils";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";

export function Stat({
  label,
  value,
  hint,
  delta,
  icon,
  className,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  delta?: { value: number; tone?: "up" | "down" | "auto" } | null;
  icon?: React.ReactNode;
  className?: string;
}) {
  const tone = delta?.tone ?? (delta && delta.value < 0 ? "down" : "up");
  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div className="flex items-center gap-2 text-muted text-caption uppercase tracking-[0.08em]">
        {icon}
        {label}
      </div>
      <div className="flex items-baseline gap-3">
        <div className="display num text-h1 text-foreground font-normal">{value}</div>
        {delta ? (
          <span
            className={cn(
              "inline-flex items-center gap-0.5 text-caption font-medium",
              tone === "up" ? "text-success" : "text-danger",
            )}
          >
            {tone === "up" ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
            {Math.abs(delta.value)}%
          </span>
        ) : null}
      </div>
      {hint ? <div className="text-caption text-muted">{hint}</div> : null}
    </div>
  );
}
