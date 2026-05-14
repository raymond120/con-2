"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  leadingIcon?: React.ReactNode;
  trailingIcon?: React.ReactNode;
  inputSize?: "sm" | "md" | "lg";
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, leadingIcon, trailingIcon, inputSize = "md", ...props }, ref) => {
    const heights = { sm: "h-9", md: "h-11", lg: "h-12" } as const;
    return (
      <div
        className={cn(
          "relative flex items-center bg-surface rounded-pill",
          "shadow-[inset_0_0_0_1px_hsl(var(--hairline))]",
          "focus-within:shadow-[inset_0_0_0_1px_hsl(var(--primary)),0_0_0_4px_rgba(255,138,0,0.10)]",
          "transition-all duration-200",
          heights[inputSize],
        )}
      >
        {leadingIcon ? (
          <span className="pl-4 text-muted-2 flex items-center">{leadingIcon}</span>
        ) : null}
        <input
          ref={ref}
          className={cn(
            "flex-1 bg-transparent outline-none px-4 text-[14px] placeholder:text-muted-2",
            "text-foreground",
            leadingIcon && "pl-2.5",
            trailingIcon && "pr-2.5",
            className,
          )}
          {...props}
        />
        {trailingIcon ? (
          <span className="pr-4 text-muted-2 flex items-center">{trailingIcon}</span>
        ) : null}
      </div>
    );
  },
);
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "block w-full bg-surface rounded-2xl px-4 py-3 text-[14px] outline-none",
      "shadow-[inset_0_0_0_1px_hsl(var(--hairline))] placeholder:text-muted-2",
      "focus:shadow-[inset_0_0_0_1px_hsl(var(--primary)),0_0_0_4px_rgba(255,138,0,0.10)]",
      "transition-all duration-200 resize-none",
      className,
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";
