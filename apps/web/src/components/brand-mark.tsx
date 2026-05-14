import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * The Conserige falcon emblem. The mark IS the rounded-square pattern —
 * it sits on whatever surface it's placed on, with no frame, tile, or background.
 * The asset is a tightly-cropped PNG with a transparent background, generated
 * by `scripts/crop-logo.cjs`.
 */
export function BrandMark({
  size = 40,
  className,
  glow = false,
}: {
  size?: number;
  className?: string;
  glow?: boolean;
}) {
  return (
    <Image
      src="/brand/logo.png"
      alt="Conserige"
      width={size * 2}
      height={size * 2}
      priority
      className={cn("shrink-0 select-none object-contain", className)}
      style={{
        width: size,
        height: size,
        filter: glow
          ? "drop-shadow(0 12px 28px rgba(201,162,74,0.45)) drop-shadow(0 1px 2px rgba(15,17,21,0.18))"
          : "drop-shadow(0 1px 1px rgba(15,17,21,0.10))",
      }}
    />
  );
}
