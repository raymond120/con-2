import * as React from "react";
import { cn, initials, resolveApiAsset } from "@/lib/utils";

export function Avatar({
  name,
  src,
  size = 36,
  tone = "warm",
  className,
}: {
  name?: string | null;
  src?: string | null;
  size?: number;
  tone?: "warm" | "cool" | "neutral";
  className?: string;
}) {
  const tonal =
    tone === "warm"
      ? "bg-[linear-gradient(135deg,#FFE6CC_0%,#FFCFA0_100%)] text-[#8A4F11]"
      : tone === "cool"
      ? "bg-[linear-gradient(135deg,#E1E7FB_0%,#C7D3FB_100%)] text-[#3B4DA8]"
      : "bg-[#EFEAE2] text-[#6B6357]";

  const resolved = resolveApiAsset(src);
  if (resolved) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={resolved}
        alt={name ?? ""}
        width={size}
        height={size}
        className={cn("rounded-full object-cover ring-1 ring-hairline", className)}
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <div
      className={cn(
        "rounded-full flex items-center justify-center font-medium ring-1 ring-hairline",
        tonal,
        className,
      )}
      style={{ width: size, height: size, fontSize: Math.max(11, Math.round(size * 0.36)) }}
    >
      {initials(name)}
    </div>
  );
}
