import { cn } from "@/lib/utils";

export function Divider({ className }: { className?: string }) {
  return <div className={cn("h-px w-full bg-hairline", className)} />;
}

export function VDivider({ className }: { className?: string }) {
  return <div className={cn("w-px h-full bg-hairline", className)} />;
}
