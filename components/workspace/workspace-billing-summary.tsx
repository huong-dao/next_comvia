"use client";

import { CopyableInfoRow } from "@/components/ui/copyable-info-row";
import type { BillingType } from "@/components/workspace/workspace-form";

/** Một dòng của `GET /workspaces` (theo membership của user). */
export type WorkspaceListItem = {
  id: string;
  name: string;
  slug?: string;
  status?: string;
  role?: string;
  joinedAt?: string;
};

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

/** Response của `GET /workspaces/:id` (BR-10). */
export type WorkspaceDetail = {
  id: string;
  name: string;
  slug?: string | null;
  status?: string;
  role?: string;
  billingProfile: BillingProfile | null;
};

/**
 * Owner xem/sửa được chi tiết workspace (BR-10). Bỏ DELETED vì backend trả 403 cho
 * GET detail/PATCH khi DELETED (BR-09, TICKET-023).
 */
export function canManageWorkspace(ws: Pick<WorkspaceListItem, "role" | "status">) {
  return ws.role === "OWNER" && ws.status !== "DELETED";
}

/** Trạng thái tải billing: `undefined` = đang tải. */
export type WorkspaceBillingState = { status: "ok"; billing: BillingProfile | null } | { status: "error" };

const BILLING_TYPE_LABELS: Record<BillingType, string> = {
  ORGANIZATION: "Tổ chức",
  INDIVIDUAL: "Cá nhân",
};

/**
 * Tóm tắt thông tin billing của workspace (Owner) để xem nhanh/sao chép mà không phải mở
 * popup "Sửa Workspace". Chỉ hiện field có giá trị, theo đúng `billingType`.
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
        Billing:{" "}
        <span className="font-semibold text-foreground">
          {BILLING_TYPE_LABELS[billing.billingType] ?? billing.billingType}
        </span>
      </p>
      {filled.length > 0 ? (
        <div className="divide-y divide-border/60">
          {filled.map((r) => (
            <CopyableInfoRow key={r.label} label={r.label} value={r.value.trim()} className="py-1.5" />
          ))}
        </div>
      ) : (
        <p className="py-1 text-sm text-muted-foreground">Chưa nhập thông tin billing.</p>
      )}
    </div>
  );
}

/** Khối billing theo trạng thái tải (đang tải / lỗi / chưa có / có dữ liệu). */
export function WorkspaceBillingBlock({ state }: { state: WorkspaceBillingState | undefined }) {
  if (state === undefined) return <p className="text-xs text-muted-foreground">Đang tải thông tin billing…</p>;
  if (state.status === "error") return <p className="text-xs text-danger">Không tải được thông tin billing.</p>;
  if (!state.billing) return <p className="text-xs text-muted-foreground">Chưa có thông tin billing.</p>;
  return <WorkspaceBillingSummary billing={state.billing} />;
}
