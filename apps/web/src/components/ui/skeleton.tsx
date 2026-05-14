import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "rounded-pill bg-[linear-gradient(90deg,#EEEAE2_0%,#F5F2EB_50%,#EEEAE2_100%)] bg-[length:200%_100%] animate-shimmer",
        className,
      )}
    />
  );
}
