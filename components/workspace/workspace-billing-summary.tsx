"use client";

import { useEffect, useState } from "react";
import { HiCheck, HiOutlineClipboardDocument } from "react-icons/hi2";
import type { BillingType } from "@/components/workspace/workspace-form";

/**
 * Billing profile trả về từ `GET /workspaces/:id` (BR-10). Field theo `billingType`
 * (field không thuộc loại đó = null). Chỉ Owner đọc được; `null` nếu workspace chưa có billing.
 */
export type BillingProfile = {
  billingType: BillingType;
  fullName?: string | null;
  citizenId?: string | null;
  taxCode?: string | null;
  address?: string | null;
  invoiceEmail?: string | null;
  phone?: string | null;
  companyName?: string | null;
  representativeName?: string | null;
};

const BILLING_TYPE_LABELS: Record<BillingType, string> = {
  ORGANIZATION: "Tổ chức",
  INDIVIDUAL: "Cá nhân",
};

/** Một dòng thông tin (nhãn trên, giá trị dưới) kèm nút sao chép. */
function CopyableInfoRow({ label, value }: { label: string; value: string }) {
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
    <div className="flex items-start justify-between gap-2 py-1.5">
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
        <p className="break-words text-sm text-foreground">{value}</p>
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

/**
 * Tóm tắt thông tin billing của workspace trên card danh sách (Owner) để xem nhanh/sao chép
 * mà không phải mở popup "Sửa Workspace". Chỉ hiện field có giá trị, theo đúng `billingType`.
 */
export function WorkspaceBillingSummary({ billing }: { billing: BillingProfile }) {
  const isOrg = billing.billingType === "ORGANIZATION";
  const rows: { label: string; value: string | null | undefined }[] = isOrg
    ? [
        { label: "Tên công ty", value: billing.companyName },
        { label: "Người đại diện", value: billing.representativeName },
        { label: "Mã số thuế", value: billing.taxCode },
      ]
    : [
        { label: "Họ và tên", value: billing.fullName },
        { label: "CCCD", value: billing.citizenId },
      ];
  rows.push(
    { label: "Số điện thoại", value: billing.phone },
    { label: "Địa chỉ", value: billing.address },
    { label: "Email nhận hóa đơn", value: billing.invoiceEmail },
  );
  const filled = rows.filter((r): r is { label: string; value: string } => Boolean(r.value?.trim()));

  return (
    <div className="rounded-xl border border-border/60 bg-surface-muted/40 px-3 py-2">
      <p className="pb-1 text-xs text-muted-foreground">
        Billing: <span className="font-semibold text-foreground">{BILLING_TYPE_LABELS[billing.billingType] ?? billing.billingType}</span>
      </p>
      {filled.length > 0 ? (
        <div className="divide-y divide-border/60">
          {filled.map((r) => (
            <CopyableInfoRow key={r.label} label={r.label} value={r.value.trim()} />
          ))}
        </div>
      ) : (
        <p className="py-1 text-sm text-muted-foreground">Chưa nhập thông tin billing.</p>
      )}
    </div>
  );
}
