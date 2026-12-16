import { cn } from "@/lib/cn";

/** Chấm đỏ kèm số cạnh tên menu. Sidebar thu gọn: ghim lên góc icon. Không hiện khi `count <= 0`. */
export function NavCountBadge({ count, compact = false }: { count: number; compact?: boolean }) {
  if (count <= 0) return null;
  const text = count > 99 ? "99+" : String(count);
  return (
    <span
      aria-label={`${count} góp ý`}
      className={cn(
        "inline-flex min-w-5 items-center justify-center rounded-full bg-danger px-1.5 text-[11px] font-bold leading-5 text-white tabular-nums",
        compact ? "absolute right-0.5 top-0.5" : "ml-auto",
      )}
    >
      {text}
    </span>
  );
}
