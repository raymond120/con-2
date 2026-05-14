import { cn } from "@/lib/utils";

export function Progress({
  value,
  className,
  tone = "primary",
}: {
  value: number; // 0..100
  className?: string;
  tone?: "primary" | "success" | "danger" | "muted";
}) {
  const fill =
    tone === "success"
      ? "bg-success"
      : tone === "danger"
      ? "bg-danger"
      : tone === "muted"
      ? "bg-muted-2"
      : "bg-[linear-gradient(90deg,#FFA94D_0%,#FF8A00_100%)]";
  return (
    <div className={cn("h-1.5 bg-[#F1ECE3] rounded-pill overflow-hidden", className)}>
      <div
        className={cn(fill, "h-full rounded-pill transition-[width] duration-700 ease-out")}
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  );
}
