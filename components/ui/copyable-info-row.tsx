"use client";

import { useEffect, useState, type ReactNode } from "react";
import { HiCheck, HiOutlineClipboardDocument } from "react-icons/hi2";
import { cn } from "@/lib/cn";

/** Dòng thông tin (nhãn trên, giá trị dưới) kèm nút sao chép giá trị. */
export function CopyableInfoRow({
  label,
  value,
  display,
  className,
}: {
  label: string;
  /** Chuỗi được sao chép (và hiển thị nếu không có `display`). */
  value: string;
  display?: ReactNode;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(t);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      // Clipboard bị chặn (quyền/môi trường) — bỏ qua, không chặn UI.
    }
  }

  return (
    <div className={cn("flex items-start justify-between gap-2", className)}>
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
        <div className="mt-1 break-words text-sm text-foreground">{display ?? value}</div>
      </div>
      <button
        type="button"
        onClick={() => void copy()}
        aria-label={`Sao chép ${label.toLowerCase()}`}
        title={copied ? "Đã sao chép" : "Sao chép"}
        className="mt-1 shrink-0 rounded-md p-1 text-muted-foreground transition hover:bg-surface-muted hover:text-foreground"
      >
        {copied ? <HiCheck className="size-4 text-success" /> : <HiOutlineClipboardDocument className="size-4" />}
      </button>
    </div>
  );
}
