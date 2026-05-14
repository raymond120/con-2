"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Pill-first button language.
 * Primary = warm peach gradient, white type, soft glow on hover.
 * Secondary = white surface, hairline ring, dark type.
 * Ghost = transparent, hover tint.
 * Each carries an optional trailing icon (defaults to ArrowRight on Primary).
 */
const buttonVariants = cva(
  [
    "inline-flex items-center justify-center gap-2 whitespace-nowrap select-none",
    "font-medium transition-all duration-200 ease-out",
    "outline-none focus-visible:shadow-glow",
    "disabled:opacity-50 disabled:cursor-not-allowed",
  ].join(" "),
  {
    variants: {
      variant: {
        primary: [
          "rounded-pill text-primary-foreground",
          "bg-[linear-gradient(135deg,#FFA94D_0%,#FF8A00_100%)]",
          "shadow-[0_8px_24px_-8px_rgba(255,138,0,0.55),inset_0_1px_0_rgba(255,255,255,0.30)]",
          "hover:shadow-[0_12px_28px_-8px_rgba(255,138,0,0.65),inset_0_1px_0_rgba(255,255,255,0.30)]",
          "active:translate-y-px",
        ].join(" "),
        secondary: [
          "rounded-pill bg-surface text-foreground",
          "shadow-[inset_0_0_0_1px_hsl(var(--hairline)),0_1px_2px_rgba(15,17,21,0.04)]",
          "hover:shadow-[inset_0_0_0_1px_hsl(var(--hairline-2)),0_2px_8px_rgba(15,17,21,0.06)]",
          "active:translate-y-px",
        ].join(" "),
        soft: [
          "rounded-pill bg-primary-soft text-primary",
          "hover:bg-[hsl(28_100%_92%)]",
        ].join(" "),
        ghost: [
          "rounded-pill text-foreground-soft",
          "hover:bg-[hsl(36_24%_94%)] hover:text-foreground",
        ].join(" "),
        dark: [
          "rounded-pill bg-foreground text-white",
          "hover:bg-[#1A1C22]",
        ].join(" "),
        danger: [
          "rounded-pill bg-danger-soft text-danger",
          "hover:bg-[hsl(0_70%_92%)]",
        ].join(" "),
        icon: [
          "rounded-full bg-surface text-foreground-soft",
          "shadow-[inset_0_0_0_1px_hsl(var(--hairline))]",
          "hover:text-foreground hover:shadow-[inset_0_0_0_1px_hsl(var(--hairline-2)),0_2px_8px_rgba(15,17,21,0.06)]",
        ].join(" "),
      },
      size: {
        sm: "h-8 px-3 text-[13px]",
        md: "h-10 px-5 text-[14px]",
        lg: "h-12 px-6 text-[15px]",
        icon: "size-9 p-0",
        "icon-sm": "size-8 p-0",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  trailingIcon?: React.ReactNode | null;
  leadingIcon?: React.ReactNode;
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "md",
      asChild,
      trailingIcon,
      leadingIcon,
      loading,
      children,
      ...props
    },
    ref,
  ) => {
    const Comp: any = asChild ? Slot : "button";
    const isIconOnly = size === "icon" || size === "icon-sm";
    // Default the trailing arrow only for primary text-buttons.
    const resolvedTrailing =
      trailingIcon === undefined && variant === "primary" && !isIconOnly ? (
        <ArrowRight className="size-4 -mr-1" strokeWidth={2.25} />
      ) : (
        trailingIcon
      );
    return (
      <Comp ref={ref} className={cn(buttonVariants({ variant, size, className }))} {...props}>
        {loading ? (
          <span className="size-3 rounded-full border-2 border-current border-r-transparent animate-spin" />
        ) : (
          leadingIcon
        )}
        {!isIconOnly ? <span className="leading-none">{children}</span> : children}
        {!isIconOnly ? resolvedTrailing : null}
      </Comp>
    );
  },
);
Button.displayName = "Button";
