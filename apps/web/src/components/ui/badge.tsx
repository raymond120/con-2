import * as React from "react";
import { cn } from "@/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-pill text-[11px] font-medium leading-none whitespace-nowrap ring-1 ring-inset",
  {
    variants: {
      tone: {
        neutral: "bg-[#F4F1EC] text-[#6B6357] ring-[#E5DFD5]",
        primary: "bg-primary-soft text-primary ring-[#FFD6A8]",
        peach: "bg-[#FFE7CC] text-[#9C5430] ring-[#F8C895]",
        blue: "bg-secondary-soft text-secondary ring-[#C7D3FB]",
        success: "bg-success-soft text-success ring-[#C2E5D2]",
        warning: "bg-warning-soft text-[#A4651A] ring-[#F1D7A8]",
        danger: "bg-danger-soft text-danger ring-[#F1C0C0]",
        info: "bg-info-soft text-info ring-[#C5DCEE]",
        gold: "bg-[#FBF3DE] text-[#8A6A1F] ring-[#EFD9A1]",
        platinum: "bg-[#EEF2F8] text-[#56657A] ring-[#D7DEE8]",
        dark: "bg-foreground text-white ring-foreground",
      },
      size: {
        sm: "px-2 py-0.5 text-[10px]",
        md: "px-2.5 py-1 text-[11px]",
        lg: "px-3 py-1.5 text-[12px]",
      },
    },
    defaultVariants: { tone: "neutral", size: "md" },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  dot?: boolean;
  dotColor?: string;
}

export function Badge({ className, tone, size, dot, dotColor, children, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ tone, size }), className)} {...props}>
      {dot ? (
        <span
          className="size-1.5 rounded-full"
          style={{ background: dotColor ?? "currentColor", opacity: dotColor ? 1 : 0.6 }}
        />
      ) : null}
      {children}
    </span>
  );
}
